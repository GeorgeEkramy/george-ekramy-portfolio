# Handover — George Ekramy Portfolio

**Prepared:** 15 December 2026 · **Updated:** 29 December 2026 (v1.0.1)
**Project root:** `D:\CV Website Instinct`
**Live:** https://george-ekramy-portfolio.vercel.app
**Entry point:** `src/main.jsx` → `src/Portfolio.jsx`
**Status:** 275 web tests (14 files) and 53 API tests passing, build clean, deployed. The only external gaps are listed in section 11.

This document is for whoever maintains the site next. `README.md` covers setup and usage; this file records the architecture, the decisions that are easy to undo by accident, and the operational details.

---

## 1. What this is

A static, single-page portfolio: Vite 8 + React 19, hand-written CSS, no router, no CMS, no database, no analytics. Content lives in plain objects — translated sentences in `src/locales/*.json`, facts in `src/data.js`. The only server code is one FastAPI function for the contact form (`api/index.py`), deployed as a Vercel function.

The design is editorial with a warm sunlit layer: a characterful display face, one serif-italic accent, a mono metadata layer, a single moving ticker, and five accents per theme (orange, pink, amber, teal, lime) fed through shared `--a` to `--e` tokens and one `--rainbow` / `--grad-text` / `--grad-btn` set. Light is the welcoming default for new visitors (warm cream `#fff7e8` with espresso ink), with a warm espresso dark theme and a true-black OLED theme one click away. Decorative colour lives in aurora blobs, conic ribbons, hero confetti, per-section orbs, a pointer aura, gradient text, card rings and project art; all of it is `aria-hidden`, stops in calm mode and reduced motion, and is hidden in print.

---

## 2. Current map

```text
api/index.py               /api/health + /api/contact (JSON only, 8 KB, Origin check, IP throttle, Resend optional)
vercel.json                static build, /api/* rewrite, CSP, security headers, caching
index.html                 canonical/OG/Twitter, Person JSON-LD, hashed pre-paint theme script, noscript fallback
site.config.json           the public origin/title/description (single source)
.gitattributes             LF for every text file, binary for pdf/docx/images/fonts, so local builds match production
scripts/set-url.mjs        rewrites canonical/OG/sitemap/robots from site.config.json, atomically
scripts/make-og.mjs        captures the 1200 x 630 share card from the built page
scripts/preload-fonts.mjs  Vite plugin: sorted font preload links, so builds and the worker hash are deterministic
scripts/build-sw.mjs       writes dist/sw.js, precaching the built shell, CV PDF and vCard for offline use
public/                    CV PDF, vCard, sitemap.xml, robots.txt, manifest, icons, og-image.png, _headers
src/Portfolio.jsx          the page shell: header, rail, progress, sections, lazy assistant
src/offline-downloads.js   offline <a download> clicks served from the worker cache as a blob
src/components/*.jsx       one file per section, plus Header/Footer/ToTop/MotionToggle
src/components/ui/*.jsx    SectionHead, Counter, Words, ProjectArt, Chips, ThemeGlyph, CopyButton
src/lab/                   random.js, match.js, classify.js, neural.js, signal.js, rl.js
                           + FitCheck/ClassifierSandbox/NeuralPlayground/DriftWatch/CartPole
src/assistant/             chat.js (intents + answers), cv.js (CV corpus), entities.js, nlp.js, langid.js, ChatPanel.jsx
src/data.js                language-independent content
src/i18n.jsx               t(), detection, switcher state, RTL
src/locales/*.json         29 files × 262 keys
src/index.css              tokens, themes, layout, motion, print, forced colours
tests/                     Vitest suites (14 files) + tests/test_api.py
.github/workflows/ci.yml   web tests + build, API tests, production audit
```

---

## 3. Content model

- **Sentences** are locale keys, one file per language. Nothing user-visible is built in English inside a component.
- **Facts** (dates, organisations, project names, stacks, links) live in `src/data.js` and are not translated. Project titles, employer names, certificate names, universities and course titles stay in English on every locale on purpose; English blocks carry `lang="en"` so a screen reader switches voice.
- **The CV is the source of truth.** `public/George_Ekramy_CV.pdf` and `docs/CV*.docx` must agree with `src/data.js` and `en.json`. The page shows Arabic (native), English (full professional) and German (A1) — the same three the PDF lists.
- **Adding a locale:** copy `en.json`, translate all 262 keys, add the entry with its `dir` to `LANGUAGES` in `src/i18n.jsx`. `tests/locales.test.js` enforces parity, placeholders, non-empty values and that only `ar`, `ur`, `he` and `fa` are rtl.
- **Language switches are truthful.** Locale chunks load through `createLocaleStore()` in `src/i18n.jsx`: successful chunks are cached, concurrent loads share one import, and a failed chunk resolves to `null` without caching so a later visit can retry. `I18nProvider` commits the strings, `<html lang>/<dir>`, `localStorage` and cross-tab sync only for the latest request that actually loaded; a failed stored language falls back to English as the effective language while keeping the stored preference, and a failed manual switch or sync keeps the current language. `tests/i18n.test.jsx` covers it.
- **Adding a project:** add the object to `PROJECTS` in `src/data.js` (including `repo`/`repoLabel`, and `demo`/`demoLabel` when a live site exists; omit `start`/`end` when a card should show no date), add `proj.<id>.blurb` and numbered bullets to every locale, and add aliases in `src/assistant/entities.js`. The assistant corpus (`cv.js`) only needs a passage if the CV says something the page does not; a topic the page never prints belongs in `CV_TOPICS` in `entities.js`, not in `data.js`.

---

## 4. The assistant

Three layers, cheapest first:

1. **Entity resolution** (`entities.js`): a named thing becomes one card. Aliases are what a visitor might type; the card's label and summary come from the page's own keys. Longest alias wins.
2. **Intent matching** (`chat.js` + `nlp.js` + `langid.js`): multilingual phrases and words, Egyptian franco expansion (2 ء, 3 ع, 4 ش, 5 خ, 7 ح, 8 غ; sh/kh/gh/aa; no 6 or 9), one-edit Arabic repair, and a `depth` intent for "more detail" / "how did you build it".
3. **Retrieval**: BM25 over the page sections, then over the CV itself. A passage has to match half of the question's words *and* half of the question's information (IDF-weighted), so a common word cannot drag an unrelated passage up. English words are lightly stemmed and Arabic words are folded to a word family.

Decisions worth keeping:

- **Quoted CV passages stay English.** They are quoted verbatim from the PDF, labelled `CV · page N`, and marked `lang="en"`. Translating a quotation would be a claim nobody can check. The frame and badge are translated in all 29 locales (262 keys each).
- **Two editions of the CV, one label each.** Eighteen passages come from the two-page PDF the page links to and keep their page number. Thirty come from the long edition, appear nowhere on the page, and are labelled `CV · detail`: a page number would point at a page that does not say it.
- **The long edition is corpus only.** `doc: 'long'` marks it. It is never rendered, never part of a section overview (`tests/coverage.test.js` asserts this), and never downloaded. The long PDFs in the working tree are private source material.
- **CV-only topics are entities, not page data.** Interests, soft skills, the beam, Make Energy, Giant Coralangian, Lion & Lamb, the relativity edit, Brooks Brainery, the olympiads and the summer program live in `CV_TOPICS` in `entities.js` with `kind: 'cv'`. Putting them in `data.js` would render them on the page, which is not wanted.
- **No intent keywords were added for any of this.** The `INTENTS` tables are unchanged; reach comes from the corpus, the topics and the retrieval gate. `chat.interests` / `chat.softSkills` are locale keys used as the topic label *and* as an alias, so the question works in every language.
- **Nothing private is in the corpus.** No address, date of birth, school registration numbers, IELTS or French claims, and no mention of the scholarship anywhere. `tests/coverage.test.js` fails if any of those strings appear in `cv.js`.
- **Tags are index-only.** `cv.js` gives each passage tags ("security", "KPI", "perlin") so a topic finds it without altering the quoted words. Tests assert the signature numbers and findings are still in the corpus.
- **A named entity wins over a competing generic word.** "Live In Mars" also contains "live"; the name is the subject. See `restContent()` in `chat.js`.
- **No network in `src/assistant/`.** A test fails on `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon` in that folder. The transcript is memory-only and resets on a language change.
- **A language change cancels a pending answer.** `ChatPanel` schedules answers on a 320 ms timer whose closure holds the old `t` and assistant; the language-change effect must clear that timer before resetting the greeting and busy state, or the old answer lands in the new transcript. `tests/chat-ui.test.jsx` covers opening, the delayed answer, Escape focus restore, Start over and this cancellation.
- **Answers link their sources and can be copied.** Project cards, recommendations and the overview include the live demo and/or GitHub repository links (`chat.linkDemo` / `chat.linkRepo` in the overview and repo list, `proj.open` / `proj.repo` on a single card). A dedicated `repos` intent ("GitHub repositories", "source code", "public repos") lists every repo-bearing project with its repository link and the profile link, and outranks the contact intent for those questions. `answerText()` in `ChatPanel.jsx` renders the visible title, body, items, source and links as plain text for a Copy button that reuses `CopyButton` (`contact.copy` / `contact.copied` / `contact.copyFailed`); the button is a 44 px target like the chips and links.
- **Follow-ups go deeper or sideways.** `withFollowUps()` in `chat.js` appends the CV depth chip when a passage exists and then at most two related section chips from `RELATED` (all labels reuse existing locale keys, plus `chat.repos`), so answers lead to the next useful question. The starter row offers experience, projects, public GitHub repositories, skills, education, contact and the project recommendation chip. `tests/chat.test.js` expects `github` to resolve to `repos` and keeps contact questions on `contact`.

---

## 5. The lab

Five tools in the Lab section (`src/components/Lab.jsx`), each with its logic in a plain module that the tests import directly. Nothing here talks to a network: `tests/lab.test.js` fails if any file in `src/lab/` calls `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon` or a dynamic `import()`, and it fails if a model file (`.onnx`, `.bin`, `.safetensors`, `.gguf`, `.wasm`) ever appears in the folder.

- **`random.js`** — `mulberry32` and a Box–Muller `gaussian`. Every demo uses a seed, never `Math.random`, so a screenshot, a test and a visitor all see the same thing. Do not "improve" this by unseeding it.
- **`match.js`** — builds a corpus of citable documents from the page's own content (one per project, role, school, skill group and certificate, each with an `href` to its section), drops advert filler and bare years, then scores a pasted job description by IDF-weighted coverage. Output: score, matched documents with the terms they supply, and the gaps. Repetition cannot move the score (the term set is deduplicated), and the text stays in React state only. `FitCheck` derives the result from the checked text and the current corpus rather than storing it separately, so a language switch re-scores the same description against the new language's page content and refreshes evidence labels and gaps; editing, loading the sample or clearing resets it.
- **`classify.js`** — a logistic regression on 600 seeded synthetic motor readings, split 480/120, standardised on the training half, 400 full-batch epochs at a fixed learning rate. `contributions()` returns the exact logit split, `w·z` per reading plus the bias, so the bars add up to the answer instead of approximating it. `metricsAt()` recomputes precision, recall and accuracy on the held-out rows at any threshold; the UI calls it on every slider move.
- **`neural.js`** — a 2–8–1 tanh network, hand-written backpropagation, 33 parameters (24 weights, 9 biases), full-batch gradient descent. `trainStep` returns the loss it descended *from*, which is what the UI labels. Presets: `xor`, `circle`, `spiral`. `NeuralPlayground` measures every stat with `readStats(net, points, epoch)` (first paint, reset, calm batch, point add, the running flush and both stop paths). Its canvas has an explicit Class A / Class B toggle for taps and clicks, uses Shift-click for the other class, and is itself focusable (`role="application"`, labelled and described by the hint): arrow keys move a visible cursor in 10% steps, Enter/Space adds the selected class, Shift+Enter/Space adds the other, and key repeat is ignored. Pointer clicks hide the keyboard cursor but leave it at the click point.
- **`rl.js`** — the standard cart-pole physics and tabular Q-learning over 120 states (8 angle buckets, 5 pole-speed buckets, 3 cart-speed buckets, 240 numbers). `train()` trains and decays exploration, `episode({ learn: false })` evaluates without touching the table. The bucket edges were chosen by training candidates offline and comparing held-out survival; the showpiece table is kept only when it measures better on eight fixed validation runs.
- **`signal.js`** — a simulated stream plus a causal rolling z-score detector. Window statistics come only from samples before the current one, so a fault alarms on its first sample and a sustained step re-centres after one window. That is intended behaviour, not a bug; `detect()` is tested against a tampered future.

The scroll progress bar's `useScrollProgress()` measures the page maximum at mount, on scroll/resize and whenever `ResizeObserver` reports a body height change (language switch, lab results, font load), so the ratio stays correct when the layout height changes without scrolling. Calm mode (`html[data-fx='0']`) changes the presentation only and takes effect immediately through `useCalm()` in `src/hooks/useMotion.js`, which subscribes to the shared motion store: `NeuralPlayground` runs 120 steps per click instead of animating, `DriftWatch` jumps the chart to the window after an injected fault and to the last sample when Start is pressed, and `CartPole` plays a run out in one frame and leaves it on its last position. Turning calm mode on mid-run stops the training loop, the drift interval or the physics animation; the hero `Counter`s snap to their final numbers and never replay when motion is switched back on. No number is hidden in any mode. The neural canvas is an interactive, labelled, focusable control with a text summary; the decorative cart-pole canvas is `aria-hidden` with a visually hidden `role="status"` summary, the drift chart carries an `aria-label`, and the classifier is pure text and labelled ranges, so every tool is usable without seeing the picture.

---

## 6. Design system notes

- **Themes:** `light` (default), `dark` and `oled`. Tokens live in `:root` and each `[data-theme]` block. Never hard-code a colour in a component when a token exists. Each theme defines `--a` to `--e`, `--rgb-a` to `--rgb-e`, `--grad-text` and `--grad-btn`; light uses deep warm gradient stops with white button ink, while dark and OLED use warm pastel stops with espresso button ink, so body text is at least 7:1 and every gradient text stop, link and button pair is at least 4.5:1 (`tests/design.test.jsx` measures the token pairs). The `theme-color` in `index.html` (`#FFF7E8` light, `#1B120B` dark, `#000000` OLED), `src/hooks/useTheme.js` and `public/site.webmanifest` must stay in sync (`tests/theme.test.jsx`), the pre-paint script must keep `light` as the fallback for new visitors regardless of OS preference, and the hashed inline script must stay in sync with `vercel.json` and `public/_headers`.
- **Sunlit motion layer:** the final `src/index.css` section holds the joy layer (aurora, confetti, cursor aura, section orbs, gradient text, card rings, art glow, timeline). It must keep its `html[data-fx='1']` lite tier, `html[data-fx='0']` calm stop, `prefers-reduced-motion` fallback, `forced-colors` fallback and print reset; `tests/design.test.jsx` guards all five. Add no translatable strings for decoration, and keep decorative nodes inside an `aria-hidden` container.
- **Type:** Bricolage Grotesque Variable for headings/counters, Instrument Serif italic for the hero accent, Inter Variable for body, JetBrains Mono Variable for metadata. All self-hosted via `@fontsource`; do not add Google Fonts or any third-party font origin. The serif is gated off `ar/fa/ur/he` because the face has no glyphs there.
- **Radius and spacing:** cards use `--radius` (22 px). Section rhythm comes from `clamp()` paddings; do not add fixed page widths inside sections.
- **Ticker:** decorative (`aria-hidden`), built from `SKILL_GROUPS` and `PROJECTS`, duplicated for a seamless loop, paused on hover, reversed under RTL, stopped at its start in calm/reduced motion, hidden in print. If you change its content, keep it derivative — never the only place a fact appears.
- **Motion tiers:** `data-fx="0"` stops animation, `1` is low-end, `2` standard, `3` full. Calm mode must never hide information.
- **Print:** a white A4 document with no nav, rail, ticker, form or assistant. The hero prints the contact line; credential profile URLs print once in Contact.
- **Forced colours:** every custom control gets a real border under `@media (forced-colors: active)`; the assistant, menu bars and rail have explicit rules.
- **RTL:** logical properties everywhere (`inset-inline`, `margin-block`, `border-start-*`). Test ar/fa/ur/he after layout changes; the ticker direction and the serif gate are the two places that are script-aware on purpose.

---

## 7. Security posture

- **CSP:** one hashed inline script (pre-paint theme). Any edit to it changes the hash; update `vercel.json` and `public/_headers`. `tests/content.test.js` recomputes the LF-normalised hash and fails if either file drifts, and checks that every security header matches between the two files. `style-src 'unsafe-inline'` remains because React writes inline styles.
- **Contact endpoint:** JSON-only (`415` otherwise), 8 KB body cap, Origin allowlist (`403` otherwise), per-IP throttle, field-name-only 422s, no user input echoed, optional Resend delivery. Without `RESEND_API_KEY`/`CONTACT_TO` it returns `503` and the page falls back to mailto. The form note and button describe both paths; message content is never stored on the site or in browser storage (only rate-limit timestamps). The browser mirrors the endpoint's name 2–80, email 5–254 (1–64 local, 1–190 domain, 2–24 TLD) and message 20–2000 rules plus control-character checks; a 422 is mapped back to its fields and rolls back the local attempt, a 413 becomes a message-too-long error, and CRLF in a message is normalised to LF before the control check on both sides. The browser guard and the endpoint share the same 5-per-10-minute throttle (`CONTACT_RATE_LIMIT` defaults to 5, `RATE_WINDOW` is 600 s), so a server 429's `Retry-After` and the form copy agree. Field errors are stored as translation keys and rendered through the active locale, so they re-translate on a language switch, and the error summary clears once editing fixes the last invalid field. Length and email-shape checks count Unicode code points (`Array.from`), matching Python `len()` for emoji and other astral characters. Controls (C0/C1, DEL and BOM) are checked on the raw value before trimming on both sides, so edge controls are rejected; ordinary surrounding whitespace still trims before length, email-shape, posting and drafting. Secrets live in Vercel env vars, never in the repo. Every API response, including the early transport-guard rejections (`400`/`403`/`411`/`413`/`415`), the `422`, the `429`, delivery failures and an unhandled `500`, carries `nosniff`, `no-referrer`, `no-store`, the `default-src 'none'` CSP and `Cross-Origin-Resource-Policy: same-origin`; the set is defined once in `SECURITY_HEADERS` and applied by both `_error()` and the middleware. The contact Copy buttons report `Copied` only when `navigator.clipboard.writeText` resolves or `execCommand('copy')` returns `true`; both failing shows the localized `contact.copyFailed` label with alert styling for 1.8 s and cleans up the temporary textarea in a `finally`.
- **No HTML injection surface:** no `dangerouslySetInnerHTML`; the assistant renders text nodes.
- **Dependencies:** `npm audit --omit=dev --audit-level=high` runs in CI and is currently clean. Fonts are packages, not remote requests. GitHub Actions are pinned to full commit SHAs with version comments, and `tests/content.test.js` fails on a mutable tag.
- **Out of scope, documented in SECURITY.md:** phishing/BEC, malware on the visitor's device, DNS takeover, SIM swap, insider access, IoT, cryptojacking, and volumetric DDoS beyond the platform's own protection.
- **Branch and repo hygiene:** feature branches + PRs, CI required, production deploys from `main`.

---

## 8. Deployment

- **Vercel** builds the repo (Vite preset, `npm run build`, output `dist`, Node 24) and serves the FastAPI function through the `/api/(.*)` rewrite.
- **Python runtime:** `.python-version` pins `3.12`, the version CI tests. Unpinned, Vercel falls back to its platform default, which it warns will change; `tests/content.test.js` fails if the pin and `ci.yml` disagree.
- **Headers** exist twice: `vercel.json` for Vercel, `public/_headers` for Netlify/Cloudflare. `tests/content.test.js` fails if the Cache-Control rules, the CSP hash or any security header drifts.
- **Offline shell:** `npm run build` ends with `scripts/build-sw.mjs`, which writes `dist/sw.js` with a content-hash cache name and the built shell (`index.html`, icons, manifest, every non-locale `assets/*` file, the CV PDF and the vCard: 32 files, 1,224,035 B). The 28 lazy non-English locale chunks (759,132 B) are kept out of the install precache and embedded in a deterministic `LOCALE_ASSETS` map; `src/main.jsx` registers the worker in production only and, once it is ready, sends `{ type: 'cache-locale', code }` with the non-English active `<html lang>` so that one chunk is warmed for offline use (unknown/malformed codes are ignored and cached paths are not refetched), while any other locale caches on demand through the runtime fetch handler. The cache version hash covers both the precache and every locale chunk, so a locale change still invalidates the cache. Navigations are network-first, but only `/` and `/index.html` refresh the cached page; a `<a download>` click is also a navigation and no longer overwrites `index.html` with a PDF. Offline navigations fall back to the exact cached file or `index.html`; other same-origin GETs are cache-first and fill the cache on demand; `/api/` and cross-origin requests are never intercepted. Chrome's download manager does not route downloads through the worker, so `src/offline-downloads.js` intercepts same-origin `<a download>` clicks when `navigator.onLine` is false and saves the cached bytes as a blob with the original filename; online clicks keep the native download. Old `portfolio-*` caches are deleted on activate, and `/sw.js` revalidates (`max-age=0, must-revalidate`) in both header files.
- **Changing the domain:** edit `site.config.json` (or run `npm run site:url -- https://new-origin`) and commit; the script updates canonical, OG, sitemap and robots atomically. Re-run the meta tests; they compare the four files and the share image's real dimensions.
- **Environment variables:** `RESEND_API_KEY`, `CONTACT_TO` (optional), documented in `.env.example`.
- **After deploy:** check `/api/health`, a cross-origin POST (403), `text/plain` (415), invalid JSON (422), that all of those responses carry the five hardening headers, the CSP console, and that the CV/vCard/icons all return 200.
- **If a merge lands without a deployment:** the Vercel GitHub integration normally builds `main` on every push. If `gh pr merge` returns, `vercel ls` shows nothing new and `/api/health` still reports the previous build, the webhook was dropped. Create the deployment the integration would have made, from the merge commit:

  ```sh
  curl -sS -X POST "https://api.vercel.com/v13/deployments?teamId=<team>&forceNew=1" \
    -H "Authorization: Bearer $VERCEL_TOKEN" -H "Content-Type: application/json" \
    -d '{"name":"george-ekramy-portfolio","target":"production",
         "gitSource":{"type":"github","ref":"main","sha":"<merge sha>","repoId":1498273094}}'
  ```

  Vercel aliases it to the production domain when it is ready, and `/api/health` reports the commit. A CLI deploy (`vercel deploy --prod`) is **not** a substitute: it ships the right files but carries no `VERCEL_GIT_COMMIT_SHA`, so health drops to `dev`, and `--meta githubCommitSha=…` does not fill it in either. Only a git-sourced deployment sets it.

---

## 9. Verification

- `npm test` - 275 tests across 14 files: locales/parity, content/CV parity and doc/CI/offline-worker/CSP guards (including the twelve projects, repo links and no-date rule for the seven new public repositories), metadata/sitemap, i18n (15), theme (4, including the pre-paint `theme-color` and manifest parity), motion (quality tiers, cross-tab sync and scroll progress: initial ratio, coalesced scroll frames, layout-height updates through `ResizeObserver` with scroll fixed, resize fallback and unmount cleanup), contact form (59, including the form-copy guard, API validation parity, code-point counting for astral characters, controls checked before trimming on both sides, re-translation on language switch, clearing the summary when fixed, direct-send plus fallback under a StrictMode mount effect re-run, and copy-button success, legacy fallback, failure and reset), assistant (29, including demo and repository links on cards, recommendations, the overview and the `repos` intent), assistant panel (5, including plain-text copy with both links and richer starter and follow-up chips), assistant coverage, design rules and calm counters (14, including the five-accent palette, measured token contrast, decorative `aria-hidden` aurora/confetti/cursor aura, project cards with repo links and no dates, and the lite, calm, reduced-motion, forced-colours and print fallbacks), offline downloads (3), lab logic (25), lab components (29, including a checked result re-scoring on a language switch, the neural playground's measured first paint plus pause and calm-stop flushes, its labelled class toggle and canvas contract, keyboard placement with selected and Shift classes, and pointer placement with selected and Shift classes).
- `pytest tests/test_api.py` - 53 endpoint tests (CORS, content type, size cap, validation including CRLF normalisation, code-point counting and controls checked before trimming, default 5-per-10-minute throttle, delivery fallback, and the full hardening header set on every routed response as well as early guard rejections, the error helper and an unhandled 500).
- `npm run build` — Vite build followed by `scripts/build-sw.mjs` (writes `dist/sw.js`); `dist/` is ignored by git and rebuilt by Vercel. `scripts/preload-fonts.mjs` sorts the two preload links, so two builds produce identical `dist/index.html`, `dist/sw.js` and worker cache name.
- Offline probe (`qa-offline-locale`, 48 checks, headless Chrome over CDP with the production CSP): an English first visit registers `/sw.js`, activates a controller and precaches 32 files including the CV PDF and vCard with no locale chunk requested; offline reload renders all 12 projects, 5 lab panels, 8 sections and the assistant, and offline Download CV / Save contact save the 126,610-byte PDF and 374-byte LF vCard intact. An Arabic first visit warms only `/assets/ar-*.js` (33 cache entries) and reloads offline in RTL with localised filter and hero; an English visit switching to German online caches only `/assets/de-*.js` and reloads offline in German; 0 console errors, exceptions, CSP violations, external requests or failed subresources.
- Browser harnesses (headless Chrome over CDP, kept outside the repo): `qa-lab` (24, including 320 px and an Arabic run), `qa-lab2` (30, covering the classifier, the cart-pole, calm mode, Arabic and 390 px), `qa-design` (17), `qa-smoke` (17), `qa-forced` (6), `qa-axe` (axe-core WCAG 2.2 AA over eight views: 0 violations, incomplete contrast resolved analytically), the prism-joy probe (26 Dec 2026: dark/light/OLED screenshots, live aura and pointer movement, scroll-progress parity, calm, reduced-motion, lite, RTL and print states, and axe over dark/light/chat/calm/Arabic-OLED views), `qa-projects` (162 checks over the 12 project cards, filters/status, print, axe on English 1440 and Arabic 390, a 29-locale x 320/390 matrix and a 7-language width matrix), `qa-offline-locale` (48 checks over the trimmed offline precache: English/Arabic first visits, warmed active locale, online language switch and offline reloads/downloads), `qa-chat` (69 checks over the expanded assistant: repository intent, answer links, copy button, starters/follow-ups, 44 px controls, Arabic RTL 390, calm, print, axe English 1440 and Arabic 390 and a 29-locale x 320/390 matrix), `qa-sunlit` (95 checks over the sunlit theme: fresh-visitor light default even under OS dark, theme cycle/persistence, tampered storage, measured token contrast in all three themes, live motion and pointer aura, calm, reduced motion, lite tier, forced colours, print, no-JS fallback, RTL at 390 and axe over light/dark/OLED/chat/Arabic/calm/lite) and a print-emulation probe. They run against a static server of `dist/` with the production CSP.
- Manual spot checks that automation does not cover: real screen readers, native review of machine-written locales, and a link card debugger for the share image.

---

## 10. Open decisions already made (do not silently reverse)

- No database and no CMS: content is code, reviewed in PRs.
- The page is offline-capable on purpose: a generated, same-origin-only service worker precaches the built shell, the CV PDF and the vCard, so the page, its assistant and its two downloads work offline. It never intercepts `/api/`, so no API response is cached.
- No analytics, cookies or third-party scripts.
- The assistant is on-device and offline; a hosted LLM was considered and rejected (privacy, cost, latency, and a CV does not need one).
- The lab ships no model. An in-browser LLM, an ONNX/Transformers.js blob or a speech-to-text widget needs 25 MB to 1 GB, which would break the CSP (`connect-src 'self'`), the offline promise and the mobile budget, and could not be verified from this environment. The five tools do their arithmetic in front of the visitor instead; a canned transcript would be worse than no demo.
- No WCAG conformance claim. The site is tested but not certified; `ACCESSIBILITY.md` records what is met and what is not.
- The four fonts are self-hosted; the CSP does not allow a font CDN.
- French is not listed as spoken; German is (A1).

---

## 11. Known gaps

- **STEM project links:** the three Red Sea STEM cards (hearing device, Arduino irrigation, water filtration) have no public demo or repository URL; add them to `PROJECTS` when they exist. The visualiser and platformer now link to their public GitHub repositories, and the seven new public AI/health/web repositories link to both source and live demos where available.
- **Native review:** 28 of 29 locales are machine-written; no native speaker has reviewed them. Accuracy of those strings is not claimed.
- **Contact delivery:** without Resend credentials the endpoint returns `503` and the page falls back to a mailto draft. That is the current production state.
- **Assistant scope:** it answers from this page and the CV only. Questions outside that get an honest "I couldn't match that" rather than a guess.
- **Lab scope:** the fit check compares wording against this page, not a person against a role; it cannot see anything the page does not say, and the UI says so. The neural tool and the detector are demonstrations, seeded and deterministic, not benchmarks.

---

## 12. Recipes

- **Update the CV:** replace the PDF in `public/` and both `docs/*.docx`, then update `src/data.js`/`en.json` where the page summarises it, and `src/assistant/cv.js` where the CV says more than the page (no `doc` field for a two-page claim, `doc: 'long'` for the long edition). `tests/chat.test.js` fails if a quoted fact disappears and `tests/coverage.test.js` fails if a passage becomes unreachable.
- **Add a CV passage:** one claim per chunk in `CV_CHUNKS`, with `page`, `section`, `entities` (ids used by `entities.js`) and index-only `tags`. Keep the text verbatim.
- **Add a certificate:** `CERTIFICATIONS` in `data.js`, a locale key for any prose, an alias in `entities.js`, and a JSON-LD `hasCredential` entry in `index.html`.
- **Change the topic vocabulary:** edit `INTENTS` in `chat.js`. Content intents are ordered before small talk so a one-word tie never resolves to "hello".
- **Regenerate the Arabic model:** `npm run model:ar` after editing the franco/Arabic vocabulary in `nlp.js`.
- **New section:** add the id to `SECTIONS` in `data.js` in DOM order, the component, the locale keys, the `SectionHead` index, and the fixed section-order assertion in `tests/content.test.js`.
- **Add a lab tool:** put the arithmetic in its own module under `src/lab/` with no DOM and no network, seed any randomness, add the keys to `en.json` and the 28 siblings (`tests/locales.test.js` enforces parity and placeholders), then a unit test beside `tests/lab.test.js` and a component smoke test beside `tests/lab-ui.test.jsx`. Every visible string must be a locale key; pictorial canvas output needs an accessible label or an `aria-hidden` canvas plus a text summary, and an interactive canvas needs a focusable keyboard path.
- **Regenerate the share card:** `npm run build && npm run preview`, then `node scripts/make-og.mjs http://127.0.0.1:4173/` (defaults to the sunlit light theme; an optional second argument picks `dark`, `oled` or `light`). It needs a local Chrome; set `CHROME_PATH` if it is not in the usual place. The script refuses a crop that would cut the hero lede, writes exactly 1200 x 630, and `tests/meta.test.js` re-reads the PNG header afterwards - so commit the PNG, not the harness output.
