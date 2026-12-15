# George Ekramy: AI/ML portfolio

Vite 6 + React 19, plain CSS, `lucide-react` icons, self-hosted fonts. The site is static and stays static: the only server code is one small FastAPI function for the contact form. No database, no trackers, no cookies.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm run preview  # serve dist/ locally
npm test         # Vitest + jsdom (133 tests)
pytest tests/test_api.py   # 28 API tests
```

## Structure

```text
api/index.py               FastAPI contact endpoint (JSON only, 8 KB cap, Origin check, per-IP throttle)
vercel.json                static build, /api/* rewrite, CSP and security headers, asset caching
index.html                 meta/OG/canonical, Person JSON-LD, pre-paint theme script (CSP-hashed), noscript fallback
site.config.json           the public origin, title and description, in one place
scripts/set-url.mjs        rewrites canonical/OG/sitemap/robots from site.config.json (atomic, https-only)
public/_headers            same headers/caching for Netlify / Cloudflare Pages
public/                    CV pdf, vCard, sitemap.xml, robots.txt, web manifest, icons, og-image.png
src/main.jsx               fonts + providers
src/Portfolio.jsx          the 66-line shell: header, rail, sections, assistant mount
src/components/            Header, Hero, Experience, Education, Projects, Skills, Credentials, Contact, Footer
src/components/ui/         SectionHead, Counter, Words, ProjectArt, Chips, ThemeGlyph, CopyButton
src/assistant/             chat.js, cv.js, entities.js, nlp.js, langid.js, ChatPanel.jsx, ar-model.json
src/data.js                language-independent content (education, dates, orgs, tools, links)
src/i18n.jsx               t(), language detection, switcher state, RTL
src/locales/*.json         one file per language (29, 155 keys each)
src/motion.js              pointer/scroll/tilt motion, quality tiers, cross-tab sync
src/index.css              tokens, themes, layout, motion, print, forced colours
tests/                     Vitest suites + the pytest API suite
.github/workflows/ci.yml   web tests + build, API tests, production dependency audit
```

## Editing content

Sentences live in `src/locales/en.json` (and the other 28 files). Dates, company/tool names, education entries and links live in `src/data.js`. Project, company, tool and certificate names are intentionally not translated; university and school names and course titles stay in English for the same reason. Project context lines are split so the prose is translated: `Red Sea STEM` stays as data, while "Capstone, team of {n}" and "{course} course" come from `proj.ctxCapstone` / `proj.ctxCourse`, with the team size localised (`toLocaleString(lang)`).

29 UI languages: en, zh, hi, es, fr, ar, bn, pt, ru, ur, id, de, el, ja, tr, vi, ko, it, ta, te, pl, nl, sv, da, cs, ro, uk, he, fa. Arabic, Urdu, Hebrew and Persian are RTL; the layout uses logical properties, so everything mirrors. To add a language, copy `en.json`, translate every one of the 155 keys, and add an entry to `LANGUAGES` in `src/i18n.jsx`; `tests/locales.test.js` enforces parity, non-empty values, placeholders and the RTL list.

The page mirrors the downloadable CV: a summary in the hero, then Experience, Education (BSc plus STEM diploma and relevant coursework), Projects, Skills, Credentials (certifications, leadership, languages) and Contact. Projects can be narrowed to Web, Hardware or Science with a labelled button group; the choice is not stored and print still lists every project. Keep `src/data.js` and `en.json` in sync with `public/George_Ekramy_CV.pdf` when the CV changes. Credentials lists the same three languages as the PDF — Arabic (native), English (full professional) and German (A1) — and so does the JSON-LD `knowsLanguage`.

## The assistant

The floating panel answers in the visitor's language, on the device, with no network request and no model download. Three layers decide an answer, cheapest first:

1. **Entity resolution** (`src/assistant/entities.js`) turns "qestit", "the audio thing" or "huawei" into one record, so a named thing is answered as itself instead of returning a whole section.
2. **Intent matching** (`chat.js`, `nlp.js`, `langid.js`) scores multilingual keywords and phrases, including Egyptian franco (2 ء, 3 ع, 4 ش, 5 خ, 7 ح, 8 غ; sh/kh/gh/aa variants; no 6 or 9) and one-edit Arabic repair.
3. **Retrieval** uses BM25 over the page's sections, then over the CV corpus.

`src/assistant/cv.js` is the part that makes the panel worth opening: 48 passages, one claim each, with an index-only tag list so a topic ("security", "KPI", "perlin") finds its passage without changing the quoted words. Eighteen come from the two-page PDF the page links to and are labelled `CV · page 1` or `page 2`; the other thirty come from the long edition of the CV, are never rendered on the page, and are labelled `CV · detail` so no answer points at a page that does not say it. Answers quote the CV verbatim and offer one scoped follow-up chip. A quoted passage stays in the CV's English and carries `lang="en"`; the frame and the badge are translated in all 29 locales. `tests/chat.test.js` asserts the signature facts are still in the corpus, and `tests/coverage.test.js` proves every passage can still be reached.

`entities.js` also declares the topics the page never prints — the beam, Make Energy, Giant Coralangian, Lion & Lamb, the relativity edit, the olympiads, the summer program, the interests and the soft skills — as `kind: 'cv'` records, so "what are your interests?" answers with the CV's own paragraphs while the page stays a summary. Two of them are labelled with locale keys (`chat.interests`, `chat.softSkills`), and that translated label is also an alias, so the question works in Arabic and German without a second keyword list.

Retrieval is deliberately conservative. A passage must contain at least half of the question's content words *and* those words must carry at least half of the question's information (IDF-weighted), which is what stops "which school did you go to" quoting the TEDx passage that happens to say "school". English words are lightly stemmed ("read" finds "reading") and Arabic words are folded to a family ("اهتماماتك" finds "الاهتمامات").

The assistant is lazy-loaded (`React.lazy`), keeps the transcript in memory only, and `tests/chat.test.js` fails if any file in `src/assistant/` calls `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`.

## Motion and reading comfort

The full experience is the default: the hero aurora drifts, the headline settles in word by word, panels reveal, counters count up, the project artwork moves, and a ticker of skill groups and project titles scrolls under the hero. The ticker is decorative (`aria-hidden`), pauses on hover, runs the other way under RTL and is hidden in print. The header follows the same language: the theme button rolls from sun to half-disc to moon as the theme advances, and the menu bars fold into an X. All of it is decorative and nothing depends on it to be read.

Motion stops in three situations: the **Reduce motion** control in the footer (stored per browser), the OS `prefers-reduced-motion` setting, and whenever the decoration scrolls out of view or the tab is in the background (an `IntersectionObserver` pauses it, which also saves battery). Calm mode removes movement only — the ticker stops at its start rather than disappearing. Every section, card, number, chip, link and the static project artwork stays, so the page never degrades into a stripped text version.

Reading supports stay on in both modes: 72-character measure, 1.6 line height, one scannable summary line per entry with a hairline accent, numbered bullets, labelled chips and a section index in the kicker (`01` to `06`). On screens 1280 px and wider a fixed `01`–`06` rail sits at the inline-end edge and highlights the section in view; it is decorative (`aria-hidden`, no pointer events) and hidden in print and on narrower screens.

Past 1,200 px of scrolling a 48 px **Back to top** link appears in the inline-end corner (mirrored under RTL, hidden in print), and it steps aside once the footer bar is in view, where the footer's own **Back to top** link takes over. While hidden it is `aria-hidden` and removed from the tab order, so it never becomes a ghost stop. On paper, the hero carries the email, phone, LinkedIn and location so a recruiter does not have to reach the last page for an address; each credential's profile URL is printed once, in Contact, instead of after all seven cards.

## Type

Headings and counters use Bricolage Grotesque (variable); the hero accent is Instrument Serif italic; body text is Inter Variable; metadata is JetBrains Mono Variable. All four are self-hosted through `@fontsource`, so the CSP keeps `font-src 'self'` and no request leaves the origin. The serif accent is Latin-only by design: `html:not(:lang(ar)):not(:lang(fa)):not(:lang(ur)):not(:lang(he))` keeps it off scripts the face cannot draw. Arabic, CJK and Indic text falls through to the system stack glyph by glyph.

## The contact endpoint

`api/index.py` is the only server code:

- `GET /api/health` returns `{"ok": true}`.
- `POST /api/contact` accepts `application/json` only (8 KB cap), checks the `Origin` header against the site and localhost, throttles per client IP, validates name/email/message, and never echoes user input in an error. Invalid fields come back as `422` with field names only.
- Delivery is optional. With `RESEND_API_KEY` and `CONTACT_TO` set, the message is sent through Resend; without them the endpoint returns `503` and the page shows the mailto fallback. `.env.example` documents both.
- `vercel.json` rewrites `/api/(.*)` to this function; the static build is unaffected.

## CSP and headers

`index.html` contains one inline script (the pre-paint theme switch). Any edit to it changes the hash:

```bash
node -e "const s=require('fs').readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(s).digest('base64'))"
```

Put the result in **both** `vercel.json` and `public/_headers`. After a build, the same command against `dist/index.html` must print the same value. Font, image and script additions do not change the hash, but a new origin in the CSP must be added to both files.

## Changing the public origin

`site.config.json` is the single source for the origin, and the tests fail if `index.html`, `public/sitemap.xml` and `public/robots.txt` drift from it:

```bash
npm run site:url -- https://george-ekramy.com
```

The script validates that the argument is an https origin with no path, writes through temp files, and stops if a pattern it expects is missing. `tests/meta.test.js` also checks the share image's real dimensions, the title/description parity and the canonical/sitemap/robots agreement.

## Deploy

### Vercel

The project is live at `https://george-ekramy-portfolio.vercel.app`. It builds from the repo: framework preset **Vite**, build `npm run build`, output `dist`, Node 24. `vercel.json` supplies the function rewrite, CSP, security headers and asset caching.

### Netlify / Cloudflare Pages

Build `npm run build`, publish `dist`. `public/_headers` supplies the same headers. The contact endpoint needs a different host (or a proxy) because these platforms do not run the Python function.

### GitHub Pages

Publish `dist`; header files and the API are ignored. If serving from a subpath, set `base` in `vite.config.js` and update the absolute `/favicon.svg` and `/George_Ekramy_CV.pdf` references.

### CI

`.github/workflows/ci.yml` runs `npm ci`, `npm test` and `npm run build` for the web app, a separate `api` job with pytest, and `npm audit --omit=dev --audit-level=high`, on pushes to `main` and on pull requests.

## Post-deploy checks

1. No CSP violations in the console and no 404s (`/favicon.svg`, `/George_Ekramy_CV.pdf`, `/robots.txt`, `/sitemap.xml`, `/site.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/george-ekramy.vcf`, `/og-image.png`).
2. Theme persists after reload and there is no light/dark flash before paint.
3. CV downloads with the right filename, **Save contact** downloads a `.vcf` that opens in the address book, both project demos, LinkedIn and GitHub open in a new tab.
4. Mobile menu: opens, traps Tab, closes on Escape and returns focus to the menu button.
5. Check 320 px and 390 px for horizontal overflow; check Arabic and Persian for mirrored layout and that the ticker runs in the reading direction.
6. Footer "Reduce motion": ambient decoration stops, the ticker stops at its start, every section and number is still visible; turning it off restores the animation.
7. Assistant: ask "qestit", "what security issues did you find?" and "more detail on your experience" — each should answer from the right passage and show a `CV · page N` badge for a quote. Then ask "how much did the beam hold?" or "what are your interests?" and check the answer is a `CV · detail` quote from the long edition rather than a section summary.
8. Contact endpoint: `GET /api/health` is 200; a cross-origin POST is 403; `text/plain` is 415; invalid JSON is 422 with field names only.
9. Share preview: paste the live URL into a card debugger; `og:image` is 1200 × 630 and `twitter:card` is `summary_large_image`.

See `CHANGELOG.md` for what changed, and `TESTING.md` / `ACCESSIBILITY.md` for verification notes.
