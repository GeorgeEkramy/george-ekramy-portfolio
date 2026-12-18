"""Minimal HTTP surface for the portfolio.

One job: receive the contact form, validate it, throttle it, and hand it to an
email provider. Nothing is stored, so there is no database, no session, no
object id and therefore no SQL injection, IDOR or session-hijacking surface on
the server.

Security decisions that matter more than the code:

* Same-origin only. No CORS middleware is installed, so a browser cannot read a
  response from another origin. POST also requires an allowed ``Origin``.
* JSON only, and ``Content-Length`` is checked before the body is parsed, so a
  large or form-encoded request is refused before it reaches Pydantic. That also
  blocks the classic "simple form" CSRF vector.
* Validation errors return field names, never the submitted values. Pydantic's
  default 422 body echoes input; ours does not.
* The mail provider call is made with a fixed URL and a timeout. No user input
  chooses a host, so there is no SSRF.
* The throttle store is bounded, so a flood cannot grow memory.
* No request body, name, email or message is logged.
"""

from __future__ import annotations

import json
import os
import re
import threading
import time
import urllib.error
import urllib.request
from collections import deque
from urllib.parse import urlparse

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, field_validator

MAX_BODY = 8 * 1024
MAX_TRACKED_IPS = 4_000
RATE_WINDOW = 600.0
EMAIL_RE = re.compile(r"^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$")
# Applied to every response, including guard rejections and the unhandled 500. The guard
# returns before call_next and the exception handler runs outside the user middleware, so
# keeping the set here (rather than only in the middleware) is what makes the promise true.
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-origin",
}
# Single-line fields reject every C0/C1 control, DEL and BOM: a newline in a name is what
# turns it into an injected mail header once a provider builds one. Controls are checked
# before trimming so edge controls cannot be stripped away unnoticed.
SINGLE_LINE_RE = re.compile(r"[\x00-\x1f\x7f-\x9f\ufeff]")
# Multiline text may keep tab and newline, but not CR, other controls or BOM.
MULTI_LINE_RE = re.compile(r"[\x00-\x08\x0b-\x0d\x0e-\x1f\x7f-\x9f\ufeff]")

app = FastAPI(
    title="Portfolio contact API",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    debug=False,
)

_hits: dict[str, deque[float]] = {}
_lock = threading.Lock()


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def _rate_limit() -> int:
    """Read on every call so tests and ops can change it without a restart."""
    try:
        return max(1, min(100, int(os.getenv("CONTACT_RATE_LIMIT", "5"))))
    except ValueError:
        return 5


def _client_key(request: Request) -> str:
    """First hop of X-Forwarded-For (set by Vercel), else the socket address."""
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[0].strip() if forwarded else ""
    if not ip and request.client:
        ip = request.client.host or ""
    return ip[:64] or "unknown"


def _allow(key: str) -> tuple[bool, int]:
    now = time.monotonic()
    limit = _rate_limit()
    with _lock:
        bucket = _hits.get(key)
        if bucket is None:
            if len(_hits) >= MAX_TRACKED_IPS:
                for stale in list(_hits)[: MAX_TRACKED_IPS // 2]:
                    _hits.pop(stale, None)
            bucket = deque()
            _hits[key] = bucket
        while bucket and now - bucket[0] > RATE_WINDOW:
            bucket.popleft()
        if len(bucket) >= limit:
            return False, max(1, int(RATE_WINDOW - (now - bucket[0])) + 1)
        bucket.append(now)
        return True, 0


def _configured_origins() -> set[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "")
    return {item.strip().rstrip("/").lower() for item in raw.split(",") if item.strip()}


def _origin_allowed(request: Request) -> bool:
    origin = (request.headers.get("origin") or "").strip().rstrip("/").lower()
    if not origin:
        return False
    if origin in _configured_origins():
        return True
    parsed = urlparse(origin)
    if parsed.scheme not in {"http", "https"}:
        return False
    if parsed.scheme == "http" and os.getenv("VERCEL_ENV") == "production":
        return False
    hosts = set()
    for header in ("x-forwarded-host", "host"):
        value = request.headers.get(header)
        if value:
            hosts.add(value.split(",")[0].strip().lower())
    return parsed.netloc.lower() in hosts


def _error(status: int, code: str, **extra) -> JSONResponse:
    headers = dict(SECURITY_HEADERS)
    if "retry_after" in extra:
        headers["Retry-After"] = str(extra.pop("retry_after"))
    return JSONResponse(status_code=status, content={"ok": False, "error": code, **extra}, headers=headers)


def _clean(value: str, *, allow_newline: bool = False) -> str:
    # Check before trimming: str.strip() removes \x1c-\x1f and \x85, while JS trim()
    # removes \ufeff, so trimming first would let edge controls through or diverge.
    pattern = MULTI_LINE_RE if allow_newline else SINGLE_LINE_RE
    if pattern.search(value):
        raise ValueError("control characters")
    return value.strip()


class ContactRequest(BaseModel):
    # extra="forbid" keeps the contract small: no hidden fields, no surprises.
    model_config = ConfigDict(extra="forbid")

    name: str
    email: str
    message: str
    company: str = ""

    @field_validator("name")
    @classmethod
    def valid_name(cls, value: str) -> str:
        value = _clean(value)
        if not 2 <= len(value) <= 80:
            raise ValueError("name length")
        return value

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        value = _clean(value)
        if not 5 <= len(value) <= 254 or not EMAIL_RE.match(value):
            raise ValueError("email shape")
        return value

    @field_validator("message")
    @classmethod
    def valid_message(cls, value: str) -> str:
        # Normalise CRLF before the control-character check; bare CR still fails it.
        value = _clean(value.replace("\r\n", "\n"), allow_newline=True)
        if not 20 <= len(value) <= 2000:
            raise ValueError("message length")
        return value

    @field_validator("company")
    @classmethod
    def valid_company(cls, value: str) -> str:
        # Honeypot: a real person leaves it empty. Trim so whitespace-only still counts
        # as empty, and keep the length capped.
        return value.strip()[:200]


# --------------------------------------------------------------------------- #
# transport guards
# --------------------------------------------------------------------------- #
def _is_contact_post(request: Request) -> bool:
    return request.method == "POST" and request.url.path.rstrip("/") == "/api/contact"


@app.middleware("http")
async def guard(request: Request, call_next):
    if _is_contact_post(request):
        content_type = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
        if content_type != "application/json":
            return _error(415, "unsupported_media_type")
        length = request.headers.get("content-length")
        if length is None:
            return _error(411, "length_required")
        if not length.isdigit():
            return _error(400, "bad_request")
        if int(length) > MAX_BODY:
            return _error(413, "payload_too_large")
        if not _origin_allowed(request):
            return _error(403, "forbidden_origin")

    response = await call_next(request)
    for name, value in SECURITY_HEADERS.items():
        response.headers[name] = value
    return response


# --------------------------------------------------------------------------- #
# delivery
# --------------------------------------------------------------------------- #
def deliver(payload: ContactRequest) -> bool | None:
    """Return True/False for delivery, or None when the provider is unconfigured."""
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    to = os.getenv("CONTACT_TO", "").strip()
    if not api_key or not to:
        return None

    sender = os.getenv("CONTACT_FROM", "onboarding@resend.dev").strip() or "onboarding@resend.dev"
    body = json.dumps(
        {
            "from": sender,
            "to": [to],
            "reply_to": payload.email,
            "subject": f"Portfolio enquiry from {payload.name}"[:180],
            "text": f"{payload.message}\n\n{payload.name} <{payload.email}>",
        }
    ).encode("utf-8")
    request = urllib.request.Request(
        "https://api.resend.com/emails",
        data=body,
        method="POST",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=6) as response:
            return 200 <= response.status < 300
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return False


# --------------------------------------------------------------------------- #
# routes
# --------------------------------------------------------------------------- #
@app.get("/api/health")
def health() -> dict[str, str]:
    commit = os.getenv("VERCEL_GIT_COMMIT_SHA", "")[:7]
    return {"status": "ok", "build": commit or "dev"}


@app.post("/api/contact", status_code=202)
def contact(payload: ContactRequest, request: Request):
    allowed, retry_after = _allow(_client_key(request))
    if not allowed:
        return _error(429, "rate_limited", retry_after=retry_after)

    if payload.company:
        # Honeypot: acknowledge like success, do not send, do not store.
        return JSONResponse(status_code=202, content={"ok": True})

    delivered = deliver(payload)
    if delivered is None:
        return _error(503, "delivery_unavailable")
    if not delivered:
        return _error(502, "delivery_failed")
    return JSONResponse(status_code=202, content={"ok": True})


@app.exception_handler(RequestValidationError)
async def invalid_payload(_request: Request, exc: RequestValidationError) -> JSONResponse:
    fields: list[str] = []
    for error in exc.errors():
        location = [str(part) for part in error.get("loc", ()) if part != "body"]
        if location and location[0] not in fields:
            fields.append(location[0][:32])
    return _error(422, "invalid", fields=fields[:4])


@app.exception_handler(Exception)
async def unhandled(_request: Request, _exc: Exception) -> JSONResponse:
    return _error(500, "server_error")
