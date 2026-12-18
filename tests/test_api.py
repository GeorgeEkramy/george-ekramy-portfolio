"""Contract and abuse tests for api/index.py.

These run on the real FastAPI app with Starlette's TestClient, so middleware,
validation and the error envelope are exercised together.
"""

import importlib.util
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

MODULE_PATH = Path(__file__).resolve().parents[1] / "api" / "index.py"
spec = importlib.util.spec_from_file_location("portfolio_api", MODULE_PATH)
api = importlib.util.module_from_spec(spec)
spec.loader.exec_module(api)

ORIGIN = "http://testserver"
VALID = {
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "message": "Hello George, I would like to discuss an internship on your team.",
}
HARDENED = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-origin",
}


def assert_hardened(response):
    for name, value in HARDENED.items():
        assert response.headers.get(name) == value, f"{response.status_code} is missing {name}"


@pytest.fixture()
def client(monkeypatch):
    api._hits.clear()
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("CONTACT_TO", raising=False)
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    monkeypatch.delenv("VERCEL_ENV", raising=False)
    with TestClient(api.app, raise_server_exceptions=False) as test_client:
        yield test_client
    api._hits.clear()


def post(client, payload=None, *, origin=ORIGIN, content_type="application/json", **extra):
    body = json.dumps(VALID if payload is None else payload, ensure_ascii=False).encode("utf-8")
    headers = {"Content-Type": content_type}
    if origin is not None:
        headers["Origin"] = origin
    headers.update({k.replace("_", "-"): v for k, v in extra.items()})
    return client.post("/api/contact", content=body, headers=headers)


# --------------------------------------------------------------------------- #
# health
# --------------------------------------------------------------------------- #
def test_health_is_minimal_and_hardened(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "build": "dev"}
    assert response.headers["Cache-Control"] == "no-store"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert "python" not in response.text.lower()
    assert "fastapi" not in response.text.lower()


def test_docs_and_openapi_are_disabled(client):
    assert client.get("/docs").status_code == 404
    assert client.get("/openapi.json").status_code == 404


# --------------------------------------------------------------------------- #
# happy path and provider states
# --------------------------------------------------------------------------- #
def test_valid_submission_is_accepted_when_delivery_works(client, monkeypatch):
    calls = []
    monkeypatch.setattr(api, "deliver", lambda payload: calls.append(payload) or True)
    response = post(client)
    assert response.status_code == 202
    assert response.json() == {"ok": True}
    assert len(calls) == 1
    assert calls[0].email == "ada@example.com"
    assert response.headers["Content-Security-Policy"].startswith("default-src 'none'")


def test_unconfigured_provider_says_so_instead_of_pretending(client):
    response = post(client)
    assert response.status_code == 503
    assert response.json() == {"ok": False, "error": "delivery_unavailable"}
    assert "ada@example.com" not in response.text


def test_provider_failure_is_a_generic_502(client, monkeypatch):
    monkeypatch.setattr(api, "deliver", lambda payload: False)
    response = post(client)
    assert response.status_code == 502
    assert response.json() == {"ok": False, "error": "delivery_failed"}


def test_honeypot_is_acknowledged_but_never_delivered(client, monkeypatch):
    delivered = []
    monkeypatch.setattr(api, "deliver", lambda payload: delivered.append(payload) or True)
    payload = {**VALID, "company": "https://spam.example"}
    response = post(client, payload)
    assert response.status_code == 202
    assert response.json() == {"ok": True}
    assert delivered == []


# --------------------------------------------------------------------------- #
# transport guards
# --------------------------------------------------------------------------- #
def test_cross_origin_post_is_refused(client):
    assert post(client, origin="https://evil.example").status_code == 403


def test_missing_origin_is_refused(client):
    assert post(client, origin=None).status_code == 403


def test_form_encoded_post_is_refused_before_parsing(client):
    response = client.post("/api/contact", data={"name": "x"}, headers={"Origin": ORIGIN})
    assert response.status_code == 415
    assert response.json()["error"] == "unsupported_media_type"


def test_oversized_body_is_refused(client):
    payload = {**VALID, "message": "x" * 9000}
    response = post(client, payload)
    assert response.status_code == 413
    assert response.json()["error"] == "payload_too_large"


def test_oversized_content_length_header_is_refused_without_reading(client):
    # A lying header is enough to trip the guard; the body stays tiny.
    response = client.post(
        "/api/contact",
        content=b"{}",
        headers={"Content-Type": "application/json", "Origin": ORIGIN, "Content-Length": "100000"},
    )
    assert response.status_code == 413


def test_unknown_methods_are_not_routed(client):
    assert client.get("/api/contact").status_code == 405
    assert client.options("/api/contact", headers={"Origin": ORIGIN}).status_code == 405


def test_no_cors_headers_are_returned(client):
    response = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in {k.lower() for k in response.headers}


def test_early_rejections_and_unhandled_errors_keep_every_security_header(client, monkeypatch):
    # These return before call_next, so the middleware alone would not harden them.
    responses = [
        post(client, origin="https://evil.example"),  # 403
        client.post("/api/contact", data={"name": "x"}, headers={"Origin": ORIGIN}),  # 415
        post(client, {**VALID, "message": "x" * 9000}),  # 413
    ]
    monkeypatch.setattr(api, "deliver", lambda payload: (_ for _ in ()).throw(RuntimeError("boom")))
    responses.append(post(client))  # 500 from the Exception handler

    assert [response.status_code for response in responses] == [403, 415, 413, 500]
    for response in responses:
        assert_hardened(response)
        assert "ada@example.com" not in response.text


def test_error_envelope_keeps_the_security_headers_and_retry_after():
    for status, code in [(400, "bad_request"), (403, "forbidden_origin"), (411, "length_required"), (413, "payload_too_large"), (415, "unsupported_media_type"), (500, "server_error")]:
        assert_hardened(api._error(status, code))

    limited = api._error(429, "rate_limited", retry_after=42)
    assert_hardened(limited)
    assert limited.headers["Retry-After"] == "42"


# --------------------------------------------------------------------------- #
# validation
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize(
    "payload, field",
    [
        ({**VALID, "email": "a@b"}, "email"),
        ({**VALID, "email": "ada@example.com " + "x" * 300}, "email"),
        ({**VALID, "message": "too short"}, "message"),
        ({**VALID, "name": "A"}, "name"),
        ({**VALID, "name": "Ada\nLovelace"}, "name"),
        ({**VALID, "name": "Ada\r\nBcc: evil@example.com"}, "name"),
        ({**VALID, "message": "x" * 2001}, "message"),
        ({**VALID, "unknown": "field"}, "unknown"),
    ],
)
def test_invalid_payloads_return_field_names_only(client, payload, field):
    response = post(client, payload)
    assert response.status_code == 422
    body = response.json()
    assert body["ok"] is False
    assert body["error"] == "invalid"
    assert body["fields"] == [field]


def test_validation_error_never_echoes_the_submitted_text(client):
    marker = "marker-9f3a@not-an-email"
    response = post(client, {**VALID, "email": marker})
    assert response.status_code == 422
    assert marker not in response.text
    assert "Ada Lovelace" not in response.text


def test_oversized_name_is_rejected(client):
    response = post(client, {**VALID, "name": "N" * 81})
    assert response.status_code == 422


def test_crlf_message_is_normalised_to_lf(client, monkeypatch):
    captured = []
    monkeypatch.setattr(api, "deliver", lambda payload: captured.append(payload) or True)
    payload = {**VALID, "message": "Hello George,\r\nI would like to discuss an internship on your team."}
    response = post(client, payload)
    assert response.status_code == 202
    assert captured[0].message == "Hello George,\nI would like to discuss an internship on your team."


def test_bare_cr_in_message_is_still_rejected(client):
    payload = {**VALID, "message": "Hello George,\rI would like to discuss an internship on your team."}
    response = post(client, payload)
    assert response.status_code == 422
    assert response.json()["fields"] == ["message"]


@pytest.mark.parametrize(
    "field, value",
    [
        ("name", "Ada\x1c"),
        ("name", "Ada\x0b"),
        ("name", "\x85Ada Lovelace"),
        ("name", "Ada Lovelace\ufeff"),
        ("name", "Ada Lovelace\n"),
        ("name", "Ada Lovelace\t"),
        ("name", "Ada\x80 Lovelace"),
        ("email", "ada@example.com\x85"),
        ("email", "ada@example.com\ufeff"),
        ("email", "a\x85b@example.com"),
        ("email", "a\ufeffb@example.com"),
        ("email", "ada\x80@example.com"),
        ("message", "Hello George, I would like to discuss an internship.\x0b"),
        ("message", "Hello George, I would like to discuss an internship.\x1c"),
        ("message", "Hello George, I would like to discuss an internship.\x85"),
        ("message", "Hello George, I would like to discuss an internship.\ufeff"),
        ("message", "Hello George, \x85 I would like to discuss an internship."),
    ],
)
def test_controls_are_rejected_before_trimming(client, field, value):
    response = post(client, {**VALID, field: value})
    assert response.status_code == 422
    assert response.json()["fields"] == [field]


def test_ordinary_surrounding_whitespace_is_trimmed_after_the_control_check(client, monkeypatch):
    captured = []
    monkeypatch.setattr(api, "deliver", lambda payload: captured.append(payload) or True)
    payload = {
        "name": "  Ada Lovelace\u00a0 ",
        "email": "  ada@example.com ",
        "message": "\n\t Hello George,\tI would like to discuss an internship. \n",
    }
    response = post(client, payload)
    assert response.status_code == 202
    assert captured[0].name == "Ada Lovelace"
    assert captured[0].email == "ada@example.com"
    assert captured[0].message == "Hello George,\tI would like to discuss an internship."


def test_whitespace_only_honeypot_still_delivers(client, monkeypatch):
    delivered = []
    monkeypatch.setattr(api, "deliver", lambda payload: delivered.append(payload) or True)
    response = post(client, {**VALID, "company": "   \t"})
    assert response.status_code == 202
    assert len(delivered) == 1


def test_astral_characters_count_as_one_code_point(client, monkeypatch):
    captured = []
    monkeypatch.setattr(api, "deliver", lambda payload: captured.append(payload) or True)
    short_name = post(client, {**VALID, "name": "😀"})
    assert short_name.status_code == 422
    assert short_name.json()["fields"] == ["name"]
    short_message = post(client, {**VALID, "message": "😀" * 10})
    assert short_message.status_code == 422
    assert short_message.json()["fields"] == ["message"]
    accepted = post(client, {**VALID, "name": "😀" * 41, "message": "😀" * 1001})
    assert accepted.status_code == 202
    assert captured[0].name == "😀" * 41
    assert captured[0].message == "😀" * 1001


# --------------------------------------------------------------------------- #
# throttling
# --------------------------------------------------------------------------- #
def test_rate_limit_returns_429_with_retry_after(client, monkeypatch):
    monkeypatch.setenv("CONTACT_RATE_LIMIT", "2")
    assert post(client).status_code == 503
    assert post(client).status_code == 503
    third = post(client)
    assert third.status_code == 429
    assert third.json()["error"] == "rate_limited"
    assert int(third.headers["Retry-After"]) > 0


def test_default_rate_limit_is_5_per_10_minutes(client, monkeypatch):
    monkeypatch.delenv("CONTACT_RATE_LIMIT", raising=False)
    assert api.RATE_WINDOW == 600.0
    for _ in range(5):
        assert post(client).status_code == 503
    blocked = post(client)
    assert blocked.status_code == 429
    assert 590 <= int(blocked.headers["Retry-After"]) <= 600


def test_rate_limit_is_per_client(client, monkeypatch):
    monkeypatch.setenv("CONTACT_RATE_LIMIT", "1")
    first = post(client, X_Forwarded_For="203.0.113.7")
    second = post(client, X_Forwarded_For="203.0.113.8")
    third = post(client, X_Forwarded_For="203.0.113.7")
    assert first.status_code == 503
    assert second.status_code == 503
    assert third.status_code == 429


def test_throttle_store_is_bounded(client, monkeypatch):
    monkeypatch.setenv("CONTACT_RATE_LIMIT", "100")
    monkeypatch.setattr(api, "MAX_TRACKED_IPS", 10)
    for i in range(40):
        api._allow(f"198.51.100.{i}")
    assert len(api._hits) <= 10


# --------------------------------------------------------------------------- #
# delivery contract
# --------------------------------------------------------------------------- #
def test_delivery_uses_environment_and_never_user_hosts(client, monkeypatch):
    captured = {}

    class FakeResponse:
        status = 202

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def fake_urlopen(request, timeout):
        captured["url"] = request.full_url
        captured["headers"] = dict(request.header_items())
        captured["body"] = json.loads(request.data.decode("utf-8"))
        captured["timeout"] = timeout
        return FakeResponse()

    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("CONTACT_TO", "georgedevv@gmail.com")
    monkeypatch.setenv("CONTACT_FROM", "Portfolio <portfolio@example.com>")
    monkeypatch.setattr(api.urllib.request, "urlopen", fake_urlopen)

    response = post(client)
    assert response.status_code == 202
    assert captured["url"] == "https://api.resend.com/emails"
    assert captured["body"]["to"] == ["georgedevv@gmail.com"]
    assert captured["body"]["from"] == "Portfolio <portfolio@example.com>"
    assert captured["body"]["reply_to"] == "ada@example.com"
    assert VALID["message"] in captured["body"]["text"]
    assert "Bcc" not in captured["body"]["subject"]
    assert captured["timeout"] <= 10


def test_delivery_exception_is_not_leaked(client, monkeypatch):
    def boom(*args, **kwargs):
        raise OSError("network down at 10.0.0.1")

    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("CONTACT_TO", "georgedevv@gmail.com")
    monkeypatch.setattr(api.urllib.request, "urlopen", boom)
    response = post(client)
    assert response.status_code == 502
    assert "10.0.0.1" not in response.text
