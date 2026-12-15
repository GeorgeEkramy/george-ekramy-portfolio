## What this changes

<!-- One or two sentences. Link the issue with "Closes #123". -->

Closes #

## Why

<!-- The problem, not the implementation. What was wrong, missing or slow? -->

## How

<!-- The shape of the change: files, approach, and anything a reviewer should look at first. -->

## Verified

<!-- Tick what you ran and paste anything that failed. -->

- [ ] `npm test` (148 web tests)
- [ ] `npm run build` (clean, `dist/` matches `src/`)
- [ ] `python -m pytest tests/test_api.py -q` (28 API tests)
- [ ] `npm audit --omit=dev --audit-level=high` (0 vulnerabilities)
- [ ] Browser check at 320, 390, 768 and 1440 px in both themes, plus one RTL locale
- [ ] Assistant still makes no network request (DevTools network panel)

## Screenshots

<!-- Before/after for anything visible. Delete this section if nothing renders. -->

## Checklist

- [ ] One concern per pull request, and commits that explain why.
- [ ] Every new string is a locale key in all 29 files (or no interface text was added).
- [ ] No new dependency, tracker, cookie or runtime third party.
- [ ] No private data, no private CV edition, no secret and no `.env` file.
- [ ] If the inline script in `index.html` changed, the CSP hash was updated in **both**
      `vercel.json` and `public/_headers`.
- [ ] README, TESTING, HANDOVER or CHANGELOG updated where the facts changed.
