# Security policy

## Reporting

Email **georgedevv@gmail.com** with the subject `security` and enough detail to
reproduce. Please do not open a public issue for a vulnerability. I aim to reply
within 72 hours.

## What runs where

| Piece | Runs on | Can read | Can write |
| --- | --- | --- | --- |
| The CV | Static files on Vercel's edge | public files | nothing |
| Assistant | The visitor's browser | the page's own JSON | nothing; transcript stays in memory |
| Service worker | The visitor's browser | same-origin static files (the precached shell) | the browser's Cache Storage only; `/api/` responses are never intercepted or cached |
| Contact API | One Python function (`api/index.py`) | the request | nothing; it forwards to the email provider |

There is no database, no login, no cookie, no analytics and no third-party
script. That removes whole classes of risk rather than mitigating them.

## Threat model

| Threat | Position | Control |
| --- | --- | --- |
| SQL injection | Not applicable | No database and no SQL. If Neon is added, use parameterised queries, a least-privilege role and no string-built SQL. |
| XSS | Low | React escapes by default; no `dangerouslySetInnerHTML`; CSP has no `unsafe-inline` for scripts and only a hash for the pre-paint theme script; the API always returns `application/json`. |
| CSRF | Low | No cookies or sessions. The API accepts JSON only (blocks simple-form posts), checks `Origin` against the request host, and the CSP sets `form-action 'none'`. |
| Clickjacking | None | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |
| MITM / spoofing | Low | HTTPS only, HSTS preload, `upgrade-insecure-requests`, no remote hosts, no mixed content. |
| DDoS / resource exhaustion | Reduced | Vercel edge absorbs volume; per-IP throttle (5 / 10 min), 8 KB body cap checked before parsing, bounded in-memory limiter, no heavy compute in the function. |
| API abuse / broken access control | Low | One public endpoint, no object ids, no user records, no enumeration surface, no CORS. |
| Password / credential attacks, session hijacking | Not applicable | No accounts and no sessions on the site. Repository access uses 2FA and short-lived GitHub tokens. |
| Supply chain | Monitored | Committed lockfile, `npm ci`, Dependabot, `npm audit --omit=dev` in CI, one Python dependency (FastAPI), pinned major ranges, no postinstall scripts in direct dependencies, GitHub Actions pinned to full commit SHAs. |
| Secrets | Prevented | Server-side env vars only; `.env*` ignored; nothing secret is referenced from `src/`; the API never echoes configuration. |
| Phishing / BEC / deepfakes | Out of code scope | The site collects no credentials, sends no bulk mail, and the only outbound mail is the contact form with `reply_to` set to the sender. |
| Malware / drive-by / cryptojacking | Low | No ads, no third-party embeds, no remote scripts, no miners; the only downloads are the CV PDF and the vCard. |
| DNS tunneling / spoofing, IoT, SIM swapping, insider | Out of scope / accepted | No authority over DNS or carrier accounts; no employees or shared infrastructure. DNSSEC is enabled at the registrar when a custom domain is added. |

## Hardening in the repository

- Strict CSP shared by Vercel (`vercel.json`) and Netlify/Cloudflare (`public/_headers`).
- Every API response, including early guard rejections and unhandled 500s, adds `nosniff`,
  `no-referrer`, `no-store`, `default-src 'none'` and `Cross-Origin-Resource-Policy: same-origin`.
- Validation errors return field names only, never the submitted values.
- No request bodies, addresses or messages are logged.
- The assistant test suite fails if any file in `src/assistant/` calls `fetch`,
  `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`.
- CI runs the web tests, the API tests and an audit of production dependencies.

## Deployment checklist

1. `npm test`, `npm run build`, `python -m pytest tests/test_api.py`.
2. `vercel build` (or a preview deploy) and confirm the headers on `/` and
   `/api/health`.
3. `curl -i -X POST https://<host>/api/contact` without `Origin` → `403`, with the same API
   hardening headers as `/api/health`.
4. `curl -i -X POST https://<host>/api/contact -H 'Content-Type: application/json' -H 'Origin: https://<host>' -d '{}'` → `422` with field names only, with the same headers.
5. Set `RESEND_API_KEY` and `CONTACT_TO` only when delivery should go live;
   until then the form falls back to the mailto draft.
