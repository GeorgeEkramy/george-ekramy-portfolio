# Handover — George Ekramy Portfolio

**Prepared:** 15 December 2026
**Project root:** `D:\CV Website Instinct`
**Live:** https://george-ekramy-portfolio.vercel.app
**Entry point:** `src/main.jsx` → `src/Portfolio.jsx`
**Status:** 148 web tests and 28 API tests passing, build clean, deployed. The only external gaps are listed in section 10.

This document is for whoever maintains the site next. `README.md` covers setup and usage; this file records the architecture, the decisions that are easy to undo by accident, and the operational details.

---

## 1. What this is

A static, single-page portfolio: Vite 6 + React 19, hand-written CSS, no router, no CMS, no database, no analytics. Content lives in plain objects — translated sentences in `src/locales/*.json`, facts in `src/data.js`. The only server code is one FastAPI function for the contact form (`api/index.py`), deployed as a Vercel function.

The design is editorial: a characterful display face, one serif-italic accent, a mono metadata layer, a single moving ticker, and colour limited to one accent per theme.

---

## 2. Current map

```text
api/index.py               /api/health + /api/contact (JSON only, 8 KB, Origin check, IP throttle, Resend optional)
vercel.json                static build, /api/* rewrite, CSP, security headers, caching
index.html                 canonical/OG/Twitter, Person JSON-LD, hashed pre-paint theme script, noscript fallback
site.config.json           the public origin/title/description (single source)
scripts/set-url.mjs        rewrites canonical/OG/sitemap/robots from site.config.json, atomically
public/                    CV PDF, vCard, sitemap.xml, robots.txt, manifest, icons, og-image.png, _headers
src/Portfolio.jsx          the 66-line shell: header, rail, progress, sections, lazy assistant
src/components/*.jsx       one file per section, plus Header/Footer/ToTop/MotionToggle
src/components/ui/*.jsx    SectionHead, Counter, Words, ProjectArt, Chips, ThemeGlyph, CopyButton
src/assistant/             chat.js (intents + answers), cv.js (CV corpus), entities.js, nlp.js, langid.js, ChatPanel.jsx
src/data.js                language-independent content
src/i18n.jsx               t(), detection, switcher state, RTL
src/locales/*.json         29 files × 152 keys
src/index.css              tokens, themes, layout, motion, print, forced colours
tests/                     Vitest suites (8 files) + tests/test_api.py
.github/workflows/ci.yml   web tests + build, API tests, production audit
```

---

## 3. Content model

- **Sentences** are locale keys, one file per language. Nothing user-visible is built in English inside a component.
- **Facts** (dates, organisations, project names, stacks, links) live in `src/data.js` and are not translated. Project titles, employer names, certificate names, universities and course titles stay in English on every locale on purpose; English blocks carry `lang="en"` so a screen reader switches voice.
- **The CV is the source of truth.** `public/George_Ekramy_CV.pdf` and `docs/CV*.docx` must agree with `src/data.js` and `en.json`. The page shows Arabic (native), English (full professional) and German (A1) — the same three the PDF lists.
- **Adding a locale:** copy `en.json`, translate all 155 keys, add the code to `LANGUAGES` in `src/i18n.jsx` (and to the RTL list if it is Arabic-script or Hebrew). `tests/locales.test.js` enforces parity, placeholders, non-empty values and the RTL list.
- **Adding a project:** add the object to `PROJECTS` in `src/data.js`, add `proj.<id>.blurb` and numbered bullets to every locale, and add an alias in `src/assistant/entities.js`. The assistant corpus (`cv.js`) only needs a passage if the CV says something the page does not; a topic the page never prints belongs in `CV_TOPICS` in `entities.js`, not in `data.js`.

---

## 4. The assistant

Three layers, cheapest first:

1. **Entity resolution** (`entities.js`): a named thing becomes one card. Aliases are what a visitor might type; the card's label and summary come from the page's own keys. Longest alias wins.
2. **Intent matching** (`chat.js` + `nlp.js` + `langid.js`): multilingual phrases and words, Egyptian franco expansion (2 ء, 3 ع, 4 ش, 5 خ, 7 ح, 8 غ; sh/kh/gh/aa; no 6 or 9), one-edit Arabic repair, and a `depth` intent for "more detail" / "how did you build it".
3. **Retrieval**: BM25 over the page sections, then over the CV itself. A passage has to match half of the question's words *and* half of the question's information (IDF-weighted), so a common word cannot drag an unrelated passage up. English words are lightly stemmed and Arabic words are folded to a word family.

Decisions worth keeping:

- **Quoted CV passages stay English.** They are quoted verbatim from the PDF, labelled `CV · page N`, and marked `lang="en"`. Translating a quotation would be a claim nobody can check. The frame and badge are translated (155 keys).
- **Two editions of the CV, one label each.** Eighteen passages come from the two-page PDF the page links to and keep their page number. Thirty come from the long edition, appear nowhere on the page, and are labelled `CV · detail`: a page number would point at a page that does not say it.
- **The long edition is corpus only.** `doc: 'long'` marks it. It is never rendered, never part of a section overview (`tests/coverage.test.js` asserts this), and never downloaded. The long PDFs in the working tree are private source material.
- **CV-only topics are entities, not page data.** Interests, soft skills, the beam, Make Energy, Giant Coralangian, Lion & Lamb, the relativity edit, Brooks Brainery, the olympiads and the summer program live in `CV_TOPICS` in `entities.js` with `kind: 'cv'`. Putting them in `data.js` would render them on the page, which is not wanted.
- **No intent keywords were added for any of this.** The `INTENTS` tables are unchanged; reach comes from the corpus, the topics and the retrieval gate. `chat.interests` / `chat.softSkills` are locale keys used as the topic label *and* as an alias, so the question works in every language.
- **Nothing private is in the corpus.** No address, date of birth, school registration numbers, IELTS or French claims, and no mention of the scholarship anywhere. `tests/coverage.test.js` fails if any of those strings appear in `cv.js`.
- **Tags are index-only.** `cv.js` gives each passage tags ("security", "KPI", "perlin") so a topic finds it without altering the quoted words. Tests assert the signature numbers and findings are still in the corpus.
- **A named entity wins over a competing generic word.** "Live In Mars" also contains "live"; the name is the subject. See `restContent()` in `chat.js`.
- **No network in `src/assistant/`.** A test fails on `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon` in that folder. The transcript is memory-only and resets on a language change.

---

## 5. Design system notes

- **Themes:** `light`, `dark` (default) and `oled`. Tokens live in `:root` and each `[data-theme]` block. Never hard-code a colour in a component when a token exists.
- **Type:** Bricolage Grotesque Variable for headings/counters, Instrument Serif italic for the hero accent, Inter Variable for body, JetBrains Mono Variable for metadata. All self-hosted via `@fontsource`; do not add Google Fonts or any third-party font origin. The serif is gated off `ar/fa/ur/he` because the face has no glyphs there.
- **Radius and spacing:** cards use `--radius` (22 px). Section rhythm comes from `clamp()` paddings; do not add fixed page widths inside sections.
- **Ticker:** decorative (`aria-hidden`), built from `SKILL_GROUPS` and `PROJECTS`, duplicated for a seamless loop, paused on hover, reversed under RTL, stopped at its start in calm/reduced motion, hidden in print. If you change its content, keep it derivative — never the only place a fact appears.
- **Motion tiers:** `data-fx="0"` stops animation, `1` is low-end, `2` standard, `3` full. Calm mode must never hide information.
- **Print:** a white A4 document with no nav, rail, ticker, form or assistant. The hero prints the contact line; credential profile URLs print once in Contact.
- **Forced colours:** every custom control gets a real border under `@media (forced-colors: active)`; the assistant, menu bars and rail have explicit rules.
- **RTL:** logical properties everywhere (`inset-inline`, `margin-block`, `border-start-*`). Test ar/fa/ur/he after layout changes; the ticker direction and the serif gate are the two places that are script-aware on purpose.

---

## 6. Security posture

- **CSP:** one hashed inline script (pre-paint theme). Any edit to it changes the hash; update `vercel.json` and `public/_headers`. `style-src 'unsafe-inline'` remains because React writes inline styles.
- **Contact endpoint:** JSON-only (`415` otherwise), 8 KB body cap, Origin allowlist (`403` otherwise), per-IP throttle, field-name-only 422s, no user input echoed, optional Resend delivery. Without `RESEND_API_KEY`/`CONTACT_TO` it returns `503` and the page falls back to mailto. Secrets live in Vercel env vars, never in the repo.
- **No HTML injection surface:** no `dangerouslySetInnerHTML`; the assistant renders text nodes.
- **Dependencies:** `npm audit --omit=dev --audit-level=high` runs in CI and is currently clean. Fonts are packages, not remote requests.
- **Out of scope, documented in SECURITY.md:** phishing/BEC, malware on the visitor's device, DNS takeover, SIM swap, insider access, IoT, cryptojacking, and volumetric DDoS beyond the platform's own protection.
- **Branch and repo hygiene:** feature branches + PRs, CI required, production deploys from `main`.

---

## 7. Deployment

- **Vercel** builds the repo (Vite preset, `npm run build`, output `dist`, Node 24) and serves the FastAPI function through the `/api/(.*)` rewrite.
- **Headers** exist twice: `vercel.json` for Vercel, `public/_headers` for Netlify/Cloudflare. `tests/content.test.js` fails if the Cache-Control rules drift.
- **Changing the domain:** edit `site.config.json` (or run `npm run site:url -- https://new-origin`) and commit; the script updates canonical, OG, sitemap and robots atomically. Re-run the meta tests; they compare the four files and the share image's real dimensions.
- **Environment variables:** `RESEND_API_KEY`, `CONTACT_TO` (optional), documented in `.env.example`.
- **After deploy:** check `/api/health`, a cross-origin POST (403), `text/plain` (415), invalid JSON (422), the CSP console, and that the CV/vCard/icons all return 200.

---

## 8. Verification

- `npm test` — 133 tests: locales/parity, content/CV parity, metadata/sitemap, i18n, theme, motion, contact form, assistant (27), design rules.
- `pytest tests/test_api.py` — 28 endpoint tests (CORS, content type, size cap, validation, delivery fallback, headers).
- `npm run build` — Vite build; `dist/` is ignored by git and rebuilt by Vercel.
- Browser harnesses (headless Chrome over CDP, kept outside the repo): `qa-chat` (29 checks), `qa-design` (17), `qa-smoke` (17), `qa-forced` (6). They run against a static server of `dist/` with the production CSP.
- Manual spot checks that automation does not cover: real screen readers, native review of machine-written locales, and a link card debugger for the share image.

---

## 9. Open decisions already made (do not silently reverse)

- No database and no CMS: content is code, reviewed in PRs.
- No analytics, cookies or third-party scripts.
- The assistant is on-device and offline; a hosted LLM was considered and rejected (privacy, cost, latency, and a CV does not need one).
- No WCAG conformance claim. The site is tested but not certified; `ACCESSIBILITY.md` records what is met and what is not.
- The four fonts are self-hosted; the CSP does not allow a font CDN.
- French is not listed as spoken; German is (A1).

---

## 10. Known gaps

- **STEM project links:** the two capstone cards have no public demo or repository URL; add them to `PROJECTS` when they exist.
- **Native review:** 28 of 29 locales are machine-written; no native speaker has reviewed them. Accuracy of those strings is not claimed.
- **Contact delivery:** without Resend credentials the endpoint returns `503` and the page falls back to a mailto draft. That is the current production state.
- **Assistant scope:** it answers from this page and the CV only. Questions outside that get an honest "I couldn't match that" rather than a guess.

---

## 11. Recipes

- **Update the CV:** replace the PDF in `public/` and both `docs/*.docx`, then update `src/data.js`/`en.json` where the page summarises it, and `src/assistant/cv.js` where the CV says more than the page (no `doc` field for a two-page claim, `doc: 'long'` for the long edition). `tests/chat.test.js` fails if a quoted fact disappears and `tests/coverage.test.js` fails if a passage becomes unreachable.
- **Add a CV passage:** one claim per chunk in `CV_CHUNKS`, with `page`, `section`, `entities` (ids used by `entities.js`) and index-only `tags`. Keep the text verbatim.
- **Add a certificate:** `CERTIFICATIONS` in `data.js`, a locale key for any prose, an alias in `entities.js`, and a JSON-LD `hasCredential` entry in `index.html`.
- **Change the topic vocabulary:** edit `INTENTS` in `chat.js`. Content intents are ordered before small talk so a one-word tie never resolves to "hello".
- **Regenerate the Arabic model:** `npm run model:ar` after editing the franco/Arabic vocabulary in `nlp.js`.
- **New section:** add the id to `ALL_SECTIONS` in `data.js` in DOM order, the component, the locale keys, the `SectionHead` index, and the nav test will pick it up.
