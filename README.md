# George Ekramy — AI/ML portfolio

A static, multilingual portfolio for AI and machine-learning internships, with an assistant that
answers from the CV itself, on the device, and a single hardened endpoint for the contact form.

**[george-ekramy-portfolio.vercel.app](https://george-ekramy-portfolio.vercel.app)**

[![CI](https://github.com/GeorgeEkramy/george-ekramy-portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/GeorgeEkramy/george-ekramy-portfolio/actions/workflows/ci.yml)
[![tests](https://img.shields.io/badge/tests-275%20web%20%C2%B7%2053%20API-brightgreen)](#testing-and-qa)
[![locales](https://img.shields.io/badge/locales-29-blue)](#content-and-translations)
[![licence](https://img.shields.io/badge/licence-MIT-blue)](#licence)

![The portfolio hero in the sunlit light theme](docs/screenshot.jpg)

## Why this exists

A recruiter should be able to judge the work in under a minute: read the summary, scan three
roles and twelve projects, download the CV, and ask a question if something is missing. Everything
else is built around that — no trackers, no cookies, no account, no model download, and one small
Python function for the only thing a static site cannot do.

- **Static by default.** Vite 8 + React 19, plain CSS, self-hosted fonts, `lucide-react` icons plus two local brand glyphs.
  The deployed site is `dist/` plus one FastAPI function. A generated service worker precaches
  the shell, CV PDF and vCard (and warms the visitor's active language), so the page, its downloads
  and the chosen locale work offline after a first visit. No database.
- **Three spoken languages, 29 interface languages.** The CV itself is Arabic (native), English
  (full professional) and German (A1), matching the PDF, the page and the JSON-LD. The interface
  adds 26 more locales, including four right-to-left ones.
- **An assistant that quotes the CV.** Entity resolution, intent matching and BM25 over a curated
  corpus of 48 one-claim passages; answers in the visitor's language, quotes in the CV's own
  English, and never makes a network request.
- **A contact endpoint that fails safely.** JSON only, an 8 KB cap, an Origin check, a per-IP
  throttle, field-level validation without echoing input, and a mailto fallback when delivery is
  not configured.
- **A lab instead of a demo reel.** Five tools run in the tab on seeded, tested arithmetic: a job
  description checked against the page's own evidence, a classifier whose weights you can steer, a
  two-layer network learning a boundary from clicks, a causal drift detector, and a cart-pole agent
  that teaches itself to balance. No upload, no account, no model blob.
- **Accessible and calm.** Keyboard-complete, axe reports no WCAG A/AA violations across the
  sunlit light default, dark, OLED, lite and calm mode (with the assistant open in the light run),
  a Reduce motion control that removes movement but no content, and a print stylesheet that still
  carries the contact details.

## Quick start

Prerequisites: **Node 24** (the version in `package.json` and CI) and, only for the contact API,
**Python 3.12** (pinned in `.python-version`, which Vercel reads, and in CI).

```bash
git clone https://github.com/GeorgeEkramy/george-ekramy-portfolio.git
cd george-ekramy-portfolio
npm ci

npm run dev        # http://localhost:5173
npm test           # 275 web tests (Vitest + jsdom)
npm run build      # dist/
npm run preview    # serve dist/ at http://localhost:4173

python -m venv .venv && . .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python -m pytest tests/test_api.py -q          # 53 API tests
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR on port 5173 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built `dist/` on port 4173 |
| `npm test` | Vitest + jsdom, 275 tests across 14 files |
| `npm run model:ar` | Rebuild `src/assistant/ar-model.json` (the Arabic repair table) |
| `npm run site:url -- https://example.com` | Rewrite canonical, OG, sitemap and robots from one origin |

## Structure

```text
api/index.py                 FastAPI contact endpoint: JSON only, 8 KB cap, Origin check, per-IP throttle
requirements.txt             FastAPI runtime for that function
requirements-dev.txt         pytest and httpx for tests/test_api.py
.python-version              the API runtime, pinned to the version CI tests
.gitattributes               LF line endings for text, binary marking for pdf/docx/images/fonts
.env.example                 the server-side contact variables, empty and documented
vercel.json                  framework, /api rewrite, CSP and security headers, asset caching
index.html                   meta/OG/canonical, Person JSON-LD, CSP-hashed pre-paint theme script, noscript
site.config.json             the public origin, title and description, in one place
scripts/set-url.mjs          rewrites canonical/OG/sitemap/robots from site.config.json (atomic, https only)
scripts/build-ar-model.mjs   regenerates the Arabic one-edit repair table
scripts/make-og.mjs          captures public/og-image.png from the built page (2x, downsampled to 1200 x 630)
scripts/preload-fonts.mjs    Vite plugin: sorted font preload links, so index.html and the worker hash are deterministic
scripts/build-sw.mjs         writes dist/sw.js: a content-hashed precache of the shell, CV PDF and vCard; locale chunks cached on demand
public/                      public CV pdf, vCard, sitemap, robots, web manifest, icons, og-image, _headers
src/main.jsx                 fonts + providers; registers the worker and offline download fallback in production
src/offline-downloads.js      saves CV/vCard clicks from the worker cache as a blob when the browser is offline
src/Portfolio.jsx            page shell: header, section rail, sections, assistant mount
src/components/              Header, Hero, Experience, Education, Projects, Lab, Skills, Credentials, Contact, Footer
src/components/ui/           SectionHead, Counter, Words, ProjectArt, Chips, ThemeGlyph, CopyButton, SkipLabel
src/lab/                     random.js, match.js, classify.js, neural.js, signal.js, rl.js and the five tool components
src/hooks/                   useTheme, useMotion, useActiveSection
src/lib/                     format.js (dates/numbers per locale), storage.js
src/assistant/               chat.js, cv.js, entities.js, nlp.js, langid.js, ChatPanel.jsx, ar-model.json
src/data.js                  language-independent content: education, dates, organisations, tools, links
src/i18n.jsx                 t(), language detection, switcher state, RTL
src/locales/*.json           one file per language (29 files, 262 keys each)
src/motion.js                pointer/scroll/tilt motion, quality tiers, cross-tab sync
src/index.css                tokens, themes, layout, motion, print, forced colours
tests/                       Vitest suites + the pytest API suite
.github/workflows/ci.yml     web tests + build, API tests, production dependency audit
```

## Content and translations

Sentences live in `src/locales/en.json` and the other 28 files; dates, company and tool names,
education entries and links live in `src/data.js`. Project, company, tool and certificate names are
intentionally not translated, and university, school and course titles stay in English. Context
lines are split so the prose can be translated: `Red Sea STEM` stays as data, while
"Capstone, team of {n}" and "{course} course" come from `proj.ctxCapstone` / `proj.ctxCourse`, with
the team size localised via `toLocaleString(lang)`.

The interface ships in 29 languages: `en, zh, hi, es, fr, ar, bn, pt, ru, ur, id, de, el, ja, tr,
vi, ko, it, ta, te, pl, nl, sv, da, cs, ro, uk, he, fa`. Arabic, Urdu, Hebrew and Persian are RTL;
the layout uses logical properties, so everything mirrors. To add a language, copy `en.json`,
translate all 262 keys, and add an entry with its `dir` (`ltr` or `rtl`) to `LANGUAGES` in
`src/i18n.jsx`. `tests/locales.test.js` enforces parity, non-empty values, placeholders and that
only `ar`, `ur`, `he` and `fa` are RTL; `tests/i18n.test.jsx` checks the switcher, storage and
chunk-failure behaviour.

The page mirrors the downloadable CV: a summary in the hero, then Experience (3 roles), Education
(BSc plus STEM diploma and relevant coursework), Projects (12, filterable to Web, AI & Data,
Hardware or Science; every public repository is linked, with live demos where they exist, and the
seven new GitHub projects carry no dates), Lab, Skills, Credentials (7 certifications, leadership,
3 languages) and Contact. The filter choice is not stored, and print still lists every project. Keep `src/data.js` and `en.json`
in sync with `public/George_Ekramy_CV.pdf` when the CV changes.

## The assistant

![The on-device assistant answering an experience question in the light theme, with starter chips and a Copy button](docs/assistant.jpg)

The floating panel answers in the visitor's language, on the device, with no network request and no
model download. Three layers decide an answer, cheapest first:

1. **Entity resolution** (`src/assistant/entities.js`) turns "qestit", "the audio thing" or
   "huawei" into one record, so a named thing is answered as itself rather than as a whole section.
2. **Intent matching** (`chat.js`, `nlp.js`, `langid.js`) scores multilingual keywords and phrases,
   including Egyptian franco (2 ء, 3 ع, 4 ش, 5 خ, 7 ح, 8 غ; sh/kh/gh/aa variants; no 6 or 9) and a
   one-edit Arabic repair table.
3. **Retrieval** does BM25 over the page sections, then over the CV corpus.

`src/assistant/cv.js` is the part that makes the panel worth opening: **48 passages**, one claim
each, with an index-only tag list so a topic ("security", "KPI", "perlin") finds its passage
without changing the quoted words. Eighteen come from the two-page PDF the page links to and are
labelled `CV · page 1` or `page 2`; the other thirty come from a longer edition of the CV, are
never rendered on the page, and are labelled `CV · detail` so no answer points at a page that does
not say it. Answers quote verbatim, link the matching live demo and public GitHub repository where
one exists, offer a scoped "more detail" chip plus related next questions, and carry a Copy button
that copies the visible answer with its links. A quoted passage stays in the CV's English and
carries `lang="en"`; the frame and the badge are translated in all 29 locales.

`entities.js` also declares the topics the page never prints — the beam, Make Energy, Giant
Coralangian, Lion & Lamb, the relativity edit, the olympiads, the summer program, the interests and
the soft skills — as `kind: 'cv'` records, so "what are your interests?" answers with the CV's own
paragraphs while the page stays a summary. Two are labelled through locale keys
(`chat.interests`, `chat.softSkills`), and the translated label doubles as an alias, so the question
works in Arabic and German without a second keyword list.

Retrieval is deliberately conservative. A passage must contain at least half of the question's
content words **and** those words must carry at least half of the question's information
(IDF-weighted), which is what stops "which school did you go to" quoting the TEDx passage that
happens to say "school". English words are lightly stemmed ("read" finds "reading") and Arabic
words are folded to a family ("اهتماماتك" finds "الاهتمامات").

The panel is lazy-loaded (`React.lazy`), keeps the transcript in memory only, cancels a pending
answer when the language changes (the timeout closure holds the old strings), and
`tests/chat.test.js` fails if any file in `src/assistant/` calls `fetch`, `XMLHttpRequest`,
`WebSocket`, `EventSource` or `sendBeacon`. `tests/chat-ui.test.jsx` covers the panel itself:
greeting, delayed answer, Escape restore, Start over, a language switch mid-question, plain-text
copy with live and repository URLs, richer starter chips, the "Public GitHub repositories" answer
with its repo links and profile link, and contextual follow-up chips. `tests/coverage.test.js` proves the rest: every passage
is reachable from its own words, every alias resolves, all 29 locales answer, and no private claim
(address, date of birth, registration numbers, IELTS, French, scholarship) is in the corpus.

## The lab

Five tools run inside the page, on seeded arithmetic, with no upload, no account and no model
download. They are there because a demonstration beats a description: the fit check shows how a
claim gets cited, the classifier shows a model whose weights you can move, the playground shows
backpropagation, the drift watch shows a detector being honest about what it can and cannot know,
and the cart-pole shows an agent learning from nothing but a reward. All of it is plain JavaScript
in `src/lab/`, and all of it is covered by `tests/lab.test.js` and `tests/lab-ui.test.jsx`.

- **Role fit check** (`match.js`). Paste a job description and the page answers with the evidence it
  already holds. One citable document is built per project, role, school, skill group and
  certificate; advert filler ("team player", "3 years") is dropped; every remaining term is weighted
  by inverse document frequency. The score is how much of the advert's *information* the page
  covers, followed by the documents that back it and the terms it cannot claim. Repeating a keyword
  cannot move the score, the text never leaves memory, and the section says so. A checked result is
  derived from the current page corpus, so switching language re-scores the pasted description and
  refreshes the evidence labels and gaps.
- **Classifier** (`classify.js`). Six hundred synthetic motor readings are labelled by a known rule
  plus noise, split 480/120, and fitted with full-batch logistic regression on standardised inputs,
  in four hundred epochs, while the page loads. The three sliders are the model's inputs; the
  percentage is its probability; the bars are the exact split of the logit, `w·z` per reading, which
  sums to the answer rather than approximating it. The precision, recall and accuracy under the
  chart are measured on the 120 rows training never saw, at a threshold you can move — so raising
  the threshold visibly trades recall for precision.
- **Neural playground** (`neural.js`). A 2–8–1 tanh network with hand-written backpropagation —
  33 parameters (24 weights, 9 biases), no library — drawn on a canvas as a decision boundary. The three
  presets (XOR, ring, spiral) are generated from a seeded RNG, so every visitor sees the same demo.
  Pick Class A or Class B, then tap or click the canvas to add a point of that class (hold Shift for
  the other); the canvas is focusable too, with arrow keys moving a visible cursor and Enter or Space
  adding a point (Shift for the other class). The network keeps training on whatever is there. The
  epoch, loss and accuracy shown are measured from the current net and points: the first paint reports
  the real untrained loss and accuracy instead of zero placeholders, and pausing or calm mode stopping
  a running loop flushes a final measurement rather than leaving the last 120 ms flush on screen.
- **Drift watch** (`signal.js`). A simulated 240-sample sensor stream and a causal rolling z-score
  detector: window statistics come only from past samples. An injected fault raises an alarm on the
  sample where it starts — never before it — and a sustained step re-centres the detector after one
  window, which is what a real control chart does and the reason the tool admits it out loud.
- **Cart-pole** (`rl.js`). The standard cart-pole physics — 10 N pushes, a pole that fails at
  12 degrees — with tabular Q-learning over 120 states: eight angle buckets, five pole-speed
  buckets, three cart-speed buckets, 240 numbers in the table. Nothing is pre-trained. A click runs
  300 episodes (a few milliseconds) and shows the survival curve; the table kept for the
  showpiece is the one that measured best on eight fixed validation runs, so training again cannot
  quietly make the demo worse. The run is animated normally and played out in one frame in calm mode.

The detector is the one worth reading the test for: `tests/lab.test.js` asserts that a quiet stream
at four sigma says nothing, that the first alarm lands exactly on the injected sample, and that
tampering with the future cannot change a verdict about the past. The classifier's test asserts that
the three contributions plus the bias reconstruct the logit to floating-point precision, that the
held-out score is a believable 80–95 % rather than a memorised 100 %, and that raising the threshold
moves precision up and recall down. The cart-pole's test asserts that it actually learns — a greedy
policy trained from a seed survives the full 400 steps on eight validation episodes — and that an
episode with learning switched off leaves the table byte-for-byte untouched.

**What is deliberately not here.** The usual AI-portfolio demos — an in-browser LLM, a
Transformers.js or ONNX model, a speech-to-text widget — need a weight blob of 25 MB to 1 GB.
Shipping one would break every promise this site makes: the CSP allows no third-party connection,
the page, its assistant, its active language and its CV/vCard downloads work offline after the first visit (a service worker
precaches the same-origin shell and warms the chosen locale chunk, and never caches `/api/`), mobile visits are common, and no visitor should
download a model they did not ask for. Faking it with a canned transcript would be worse. So the lab
does its arithmetic in front of you, with a few hundred weights and a seeded generator.

In calm mode the playground trains 120 steps per click instead of animating, injecting a fault
jumps the chart to the window after the fault instead of streaming to it, and a cart-pole run is
played out in one frame and left on its last position. Every tool can be completed from its controls:
the neural canvas is focusable and accepts pointer taps and keyboard placement, and the decorative
cart-pole canvas is `aria-hidden` with a text summary for screen readers; the drift chart is labelled.

## Accessibility, motion and print

- Semantic landmarks, a skip link, labelled controls, visible focus, interactive targets at least
  44 px tall, and no colour-only meaning. Light is the welcoming default for new visitors (even
  when the OS asks for dark); dark and OLED stay one click away. Axe reports no WCAG A/AA
  violations across the sunlit light default, dark, OLED, lite and calm mode, with the assistant
  open in the light run; every sunlit palette pair is measured in `tests/design.test.jsx`, which
  covers the design rules (ticker, type, RTL, calm counters, the five-accent sunlit palette with
  measured token contrast, decorative `aria-hidden`, and the lite, calm, reduced-motion,
  forced-colours and print fallbacks) and the manual pass is recorded in
  [ACCESSIBILITY.md](ACCESSIBILITY.md).
- 72-character measure, 1.6 line height, one scannable summary line per entry, numbered bullets
  and labelled chips.
- Full motion by default; it stops with the footer's **Reduce motion** control (remembered
  across visits) or the OS `prefers-reduced-motion` setting, and pauses when the decoration
  leaves the viewport or the tab is hidden. Calm mode takes effect immediately: the ticker
  stops at its start, the hero counters snap to their final numbers, and a running Lab loop
  stops. Nothing is removed.
- On paper the hero carries email, phone, LinkedIn and location, each credential's profile URL is
  printed once in Contact, and the assistant, ticker and navigator are hidden.

## The contact endpoint

`api/index.py` is the only server code.

| Request | Response |
| --- | --- |
| `GET /api/health` | `200 {"status":"ok","build":"<commit or dev>"}` |
| `POST /api/contact` (valid) | `202 {"ok":true}` when delivery is configured; `503 delivery_unavailable` otherwise |
| Cross-origin request | `403` |
| Content type other than `application/json` | `415` |
| Body over 8 KB | `413` |
| Invalid fields | `422`, field names only, input never echoed |
| Too many requests from one IP | `429` |

Delivery is optional. With `RESEND_API_KEY` and `CONTACT_TO` set, the message goes through Resend;
without them the endpoint answers 503 and the page opens a mailto draft instead, so the form never
pretends to have sent something it did not. The Copy buttons beside the contact details report
Copied only when the clipboard write or the legacy copy command actually succeeded; otherwise they
show a localized failure label for 1.8 s and reset. The form note and button state both paths in all 29
languages: direct delivery when the mail service is available, a draft in the visitor's own app
otherwise, with no message content stored on the site. The browser mirrors the endpoint's length,
email-shape and control-character rules before posting, maps a 422 back to its field errors (and a
413 to the message limit) instead of opening a draft, and sends CRLF messages as LF. The browser guard and the endpoint share the same 5-per-10-minute throttle (`CONTACT_RATE_LIMIT` defaults to 5, `RATE_WINDOW` is 600 s), so a server 429 and the form copy agree on the window. Field errors are stored as keys and rendered through the active locale, so they re-translate when the visitor switches language, and the error summary clears once editing fixes the last invalid field. Length and email-shape checks count Unicode code points, matching the API for emoji and other astral characters. Controls (C0/C1, DEL and BOM) are checked before trimming, so edge controls are rejected on both sides, while ordinary surrounding spaces and message tabs/newlines still trim and the trimmed values are posted. `.env.example` documents every variable, including
`CONTACT_FROM`, `ALLOWED_ORIGINS` and `CONTACT_RATE_LIMIT`; all are server-side only and must not
carry a `VITE_` prefix.

Every API response carries the same five hardening headers (`nosniff`, `no-referrer`, `no-store`,
the `default-src 'none'` CSP and `Cross-Origin-Resource-Policy: same-origin`), including the
transport-guard rejections (`400`, `403`, `411`, `413`, `415`), validation errors (`422`), throttle
(`429`), delivery failures (`502`, `503`) and an unhandled `500`. Guard rejections return before the
middleware's post-response step and the exception handler runs outside it, so the set is applied in
the error helper as well as in the middleware.

## Security

The threat model, the controls and what is deliberately out of scope are in
[SECURITY.md](SECURITY.md). In short: a strict CSP with one hash-pinned inline script, HSTS,
`nosniff`, `DENY` framing, a referrer policy, a permissions policy, no third-party requests, no
cookies, and a contact function that validates before it parses anything else.

`index.html` contains one inline script (the pre-paint theme switch). Any edit to it changes the
hash. The browser normalises CRLF to LF before hashing, so normalise it yourself too — otherwise a
Windows checkout prints a hash that will never match and the CSP blocks the theme script:

```bash
node -e "const s=require('fs').readFileSync('index.html','utf8').replace(/\r\n/g,'\n').match(/<script>([\s\S]*?)<\/script>/)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(s).digest('base64'))"
```

Put the result in **both** `vercel.json` and `public/_headers`; `tests/content.test.js` fails if
either file drifts from the script. After a build, the same command against `dist/index.html` must
print the same value. A new font, image or script does not change it; a new origin in the CSP must
be added to both files.

## Changing the public origin

`site.config.json` is the single source for the origin, and the tests fail if `index.html`,
`public/sitemap.xml` and `public/robots.txt` drift from it:

```bash
npm run site:url -- https://george-ekramy.com
```

The script requires an https origin with no path, query or trailing slash, writes through a
temporary file and a rename, leaves a file alone when it is already correct, and stops if a pattern
it expects is missing. `tests/meta.test.js` also checks the share image's real dimensions, the
title/description parity, canonical/sitemap/robots agreement and the sorted font preload order.

## Deployment

**Vercel (current).** Framework preset Vite, build `npm run build`, output `dist`, Node 24.
`vercel.json` supplies the function rewrite, CSP, security headers and cache rules. Pushing to
`main` deploys production; every pull request gets a preview.

**Netlify / Cloudflare Pages.** Build `npm run build`, publish `dist`; `public/_headers` carries the
same headers. The contact endpoint needs another host (or a proxy), because these platforms do not
run the Python function.

**GitHub Pages.** Publish `dist`; header files and the API are ignored. For a subpath, set `base` in
`vite.config.js` and update the absolute `/favicon.svg` and `/George_Ekramy_CV.pdf` references.

**CI.** `.github/workflows/ci.yml` runs on pushes to `main` and on every pull request: a web job
(`npm ci`, dependency audit, `npm test`, `npm run build`) on Node 24, and an API job (pytest on
Python 3.12). Both must pass before a merge.

## Testing and QA

```text
npm test                    275 tests / 14 files   locales, i18n, theme, motion, contact, content,
                                                   assistant, assistant panel, assistant coverage, design,
                                                   offline downloads, metadata, lab logic, lab components
pytest tests/test_api.py     53 tests              CORS, content type, size cap, validation,
                                                   delivery fallback, headers on every response
npm audit --omit=dev --audit-level=high            0 vulnerabilities
```

Browser checks run in headless Chrome over the DevTools protocol against the built site served with
the production CSP. The current-build harnesses are the sunlit-theme pass (95 checks: fresh-visitor
light default even under OS dark, theme cycle and persistence, measured token contrast in all three
themes, live motion and pointer aura, calm, reduced motion, lite tier, forced colours, print, no-JS
fallback and axe over light/dark/OLED/chat/Arabic/calm/lite), projects (162 checks, including the
29-locale x 320/390 matrix and width matrix) and assistant (69 checks, including repository links,
copy, follow-ups, RTL and the 58-cell locale matrix). The earlier design, smoke, lab v1/v2 and
forced-colours harnesses are recorded in [TESTING.md](TESTING.md). Where text sits on a gradient or
translucent layer axe leaves contrast "incomplete"; those nodes are covered by the measured token
ratios in `tests/design.test.jsx` and [ACCESSIBILITY.md](ACCESSIBILITY.md). The results and the
manual pass are recorded in [TESTING.md](TESTING.md).

## After a deploy

1. No CSP violations and no 404s: `/favicon.svg`, `/George_Ekramy_CV.pdf`, `/robots.txt`,
   `/sitemap.xml`, `/site.webmanifest`, both icons, `/george-ekramy.vcf`, `/og-image.png`; `/sw.js`
   answers 200 with `Cache-Control: public, max-age=0, must-revalidate`.
2. Theme persists after reload with no flash before paint; CV and vCard download with the right
   names; project demos, GitHub repository links, LinkedIn and GitHub open in a new tab.
3. Mobile menu opens, traps Tab, closes on Escape and returns focus; no horizontal overflow at
   320 px or 390 px; Arabic and Persian mirror correctly.
4. Assistant: "qestit", "what security issues did you find?", "more detail on your experience",
   "how much did the beam hold?", "what are your interests?" — each answers from the right layer,
   with `CV · page N` or `CV · detail`.
5. Lab: load the sample role and read the score, evidence and gaps; train the XOR preset and watch
   the accuracy climb; inject a fault and confirm the alarm appears with it, then clears; push the
   classifier's temperature up and watch the risk and its bar cross the threshold; train the
   cart-pole and confirm a run survives 400 steps.
6. Endpoint: health is 200; a cross-origin POST is 403; `text/plain` is 415; invalid JSON is 422
   with field names only; every one of those responses, and `/api/health`, carries the five
   hardening headers.
7. Share preview: `og:image` is 1200 × 630 and `twitter:card` is `summary_large_image`. The card is a
   capture of the built page, so after any design change run `npm run build && npm run preview`, then
   `node scripts/make-og.mjs http://127.0.0.1:4173/`, and commit the new PNG.

## Contributing

Issues and small pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the
test gate, style and the review flow. Please report security problems privately as described in
[SECURITY.md](SECURITY.md), not in a public issue.

## Licence

The **code** is MIT — see [LICENSE](LICENSE). The **content is not**: the CV PDF, the name, the
photographs, the screenshots in `docs/` and the share image remain © George Ekramy and may not be
reused or republished without permission.

## Elsewhere

[CHANGELOG.md](CHANGELOG.md) · [TESTING.md](TESTING.md) · [ACCESSIBILITY.md](ACCESSIBILITY.md) ·
[HANDOVER.md](HANDOVER.md) · [SECURITY.md](SECURITY.md)
