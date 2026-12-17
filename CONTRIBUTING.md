# Contributing

Thanks for looking. This repository is a personal portfolio, so not every change fits — but bug
fixes, accessibility findings, performance work and security reports are genuinely welcome.

## What is in scope

- A bug: a broken layout, a wrong translation, a dead link, a keyboard trap, a failing test.
- An accessibility or performance improvement that does not change the content.
- A security problem, reported **privately** as described in [SECURITY.md](SECURITY.md). Please do
  not open a public issue for a vulnerability.
- Documentation fixes.

Out of scope without a prior issue: new dependencies, analytics, cookie banners, a backend, a
database, or any feature that makes the site call a third party at runtime. The site is static and
private by design; see [README.md](README.md) and [SECURITY.md](SECURITY.md).

## Setup

```bash
npm ci
npm run dev                 # http://localhost:5173
npm test                    # 218 web tests
npm run build               # dist/
python -m venv .venv && . .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python -m pytest tests/test_api.py -q           # 28 API tests
```

Node 24 and Python 3.12 match CI. There is nothing to configure for the site itself; the contact
endpoint is optional and documented in `.env.example`.

## Before you open a pull request

1. Open an issue first for anything larger than a typo, so the direction is agreed.
2. Keep the change to one concern and write commits that explain **why**, not just what.
3. Run the gate:

   ```bash
   npm test
   npm run build
   python -m pytest tests/test_api.py -q
   npm audit --omit=dev --audit-level=high
   ```

4. If you changed anything visible, check it in a browser at 320, 390, 768 and 1440 px, in both
   themes, and in one right-to-left language (`ar`, `he`, `fa` or `ur`). The assistant must still
   answer with no network request in the DevTools network panel.
5. Say in the pull request what you changed, why, and how you verified it. Screenshots help for UI
   work.

## Style

- Match the surrounding code: the repository uses plain CSS with tokens, functional React
  components, and tests written as sentences (`expect(...)` with a readable message).
- **All interface text is a locale key.** Add the English key to `src/locales/en.json` and translate
  it in all 29 files; `tests/locales.test.js` will fail otherwise. The three spoken languages are
  Arabic (native), English (full professional) and German (A1) — keep them consistent with the CV.
- **Only one inline script exists** (`index.html`, the pre-paint theme switch). Editing it changes
  the CSP hash in `vercel.json` and `public/_headers`; the README has the command.
- **No new intent keywords in the assistant** without a test that proves the new reach; add corpus,
  entities or retrieval logic instead.
- Do not add personal data, the private CV editions or any file that is not meant to be published.

## Licence

By contributing code you agree it is licensed under the MIT licence in [LICENSE](LICENSE). The CV,
name, photographs and share image are not covered by that licence and must not be reused.
