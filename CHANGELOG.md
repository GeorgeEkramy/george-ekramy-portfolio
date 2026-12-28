# Changelog

## Offline precache trimmed: locale chunks cached on demand (29 Dec 2026)

- **Service worker (issue #114).** `scripts/build-sw.mjs` leaves the 28 non-English locale
  chunks (759,132 B) out of the install-time `PRECACHE`, trimming it from 60 files
  (1,983,015 B) to 32 files (1,224,035 B). `sw.js` embeds a deterministic locale-code to
  asset-path map, and the cache version hash still covers every locale chunk, so a locale
  change invalidates the cache.
- **Active language warmed.** `sw.js` handles `{ type: 'cache-locale', code }` by caching
  that locale chunk once (ignoring malformed or unknown codes and skipping already-cached
  paths); `src/main.jsx` sends the current non-English `<html lang>` once the registration
  is ready. Other locales keep caching on demand through the runtime fetch handler, and
  English stays in the main bundle.
- **Tests:** `tests/content.test.js` covers the trimmed precache, the locale map, version
  invalidation on a locale change and the message handler; still 275 tests across 14 files.
- **Build:** 65 dist files, two builds byte-identical, worker cache
  `portfolio-7c55db0e70a6d84a`; CSS `index-CrDwFTbJ.css` 113,305 B; JS
  `index-bEzCmPcF.js` 332,627 B (gzip 106.75 kB); lazy `ChatPanel-qSbbcrSm.js` 73,204 B
  (gzip 27.53 kB); `index.html` 8,464 B; `sw.js` 4,789 B; precache 32 files
  (1,224,035 B) plus 28 locale chunks (759,132 B) mapped on demand.
- **Verified:** `npm test` 275/275 (14 files), `pytest tests/test_api.py` 53/53,
  `npm audit --omit=dev --audit-level=high` 0 vulnerabilities. Local headless Chrome against
  `dist/` with the production CSP passed `qa-offline-locale` 48/48 (English first visit and
  offline reload with cached PDF/vCard downloads; Arabic first visit warms only `ar` and
  reloads offline in RTL; an online switch to German caches only `de` and reloads offline in
  German; 0 console errors, exceptions, CSP violations or external requests), `qa-chat` 69/69
  and `qa-projects` 162/162 (axe 0 violations). Production `/api/health` reports the merge
  commit once deployed.

## Dependency upkeep: lucide-react 1.96 with local brand icons (29 Dec 2026)

- **lucide-react 1.x (issue #111, supersedes #99).** `lucide-react` is now 1.96.0.
  Version 1 removed the `Github` and `Linkedin` brand icons, so the two local profile
  glyphs now live in `src/components/ui/BrandIcons.jsx` with the same 24-unit stroke
  geometry, `size` props, `lucide lucide-*` classes and `aria-hidden="true"` contract.
  `Contact.jsx` uses them at 18 px and `Projects.jsx` uses the GitHub glyph at 17 px;
  no other imported icon was renamed or removed.
- **Build:** 65 dist files, two builds byte-identical, worker cache
  `portfolio-00177958729d2bce`; CSS `index-CrDwFTbJ.css` 113,305 B; JS
  `index-BRhYLJVh.js` 332,475 B (gzip 106.70 kB); lazy `ChatPanel-DgKgO4n_.js` 73,204 B
  (gzip 27.53 kB); `index.html` 8,464 B; `sw.js` 4,102 B.
- **Verified:** `npm test` 275/275 (14 files), `pytest tests/test_api.py` 53/53,
  `npm audit --omit=dev --audit-level=high` 0 vulnerabilities, and local headless Chrome
  against `dist/` with the production CSP passed `qa-chat` 69/69 and `qa-projects`
  162/162 with 0 console errors, exceptions, CSP violations or external requests (axe
  0 violations). Production `/api/health` reports the merge commit once deployed.

## Dependency upkeep: Vite 8, plugin-react 6, FastAPI 0.168.5, jsdom 31.3 (29 Dec 2026)

- **Vite 8 toolchain (issue #110, supersedes #98).** `vite` is now 8.4.6 and
  `@vitejs/plugin-react` 6.4.0. The React plugin 4 line does not accept Vite 8 as a peer, so
  both were upgraded together. The Rolldown-based build still runs the font-preload plugin,
  keeps `index.html` and `sw.js` deterministic, and ships a smaller main bundle (JS 339,393 B
  → 329,099 B, gzip 109.00 → 106.50 kB; CSS 113,305 B; lazy `ChatPanel` 72,955 B;
  `index.html` 8,464 B; `sw.js` 4,102 B; 65 dist files; worker cache
  `portfolio-d5ee1948dd1511a7`). README and HANDOVER now name Vite 8.
- **Dependabot merges.** FastAPI requirement raised to `>=0.168.5,<1` (#107) and jsdom
  bumped to 31.3.0 (#97).
- **Verified:** `npm test` 275/275 (14 files), `pytest tests/test_api.py` 53/53,
  `npm audit --omit=dev --audit-level=high` 0 vulnerabilities, two `npm run build` runs
  byte-identical, and local headless Chrome against `dist/` with the production CSP passed
  `qa-chat` 69/69 and `qa-projects` 162/162 with 0 console errors, exceptions, CSP
  violations or external requests. The `qa-projects` locale matrix wait now checks the
  translated filter label after a stored-language reload, fixing a harness race where the
  page still showed English for a few frames after `<html lang>` changed. Production
  `/api/health` reports the merge commit once deployed.

## Sunlit theme: warm light default, sunlit dark/OLED, refreshed brand art (29 Dec 2026)

- **A bright, warm palette.** Light is now a sunlit cream (`#fff7e8` on `#ffedd2`) with
  espresso ink (`#2b180a` / `#45270f` / `#5e3a1e`), replacing the dark-violet prism-joy
  default. Each theme keeps five accents: light uses orange `#ea580c`, pink `#e11d74`,
  amber `#d97706`, teal `#0d9488` and lime `#65a30d` with deep text/button gradients
  (`#a82d06…#4b6a0a` and `#c2410c…#b45309`) and white ink; dark uses warm espresso grounds
  (`#1b120b` / `#2a1b10`) with sunlit accents `#ff8a3d`, `#ff6b9d`, `#ffc247`, `#2dd4bf`,
  `#a3e635`, pastel gradient stops and espresso ink; OLED keeps a true black ground
  (`#000` / `#120b06`) with the same warm accents. Glass, borders, rim light, selection,
  error text, ambient body glows and focus/link tokens were retuned to match.
- **Light is the default for new visitors.** `index.html` ships `data-theme="light"`; the
  pre-paint script defaults to light and no longer reads `prefers-color-scheme`, so a fresh
  visitor gets the sunlit theme even when the OS asks for dark. Stored `ge-theme` choices still
  win and the toggle cycles light → dark → OLED. `useTheme.js` defaults to light, and
  `theme-color` now reads `#FFF7E8` / `#1B120B` / `#000000` across `index.html`,
  `src/hooks/useTheme.js` and `public/site.webmanifest`. The noscript and pre-mount fallback
  links/boxes use the sunlit `#a82d06` / `#fff7e8` / `#2b180a` values.
- **CSP hash.** The inline pre-paint script hash was regenerated in `vercel.json` and
  `public/_headers` (`sha256-NRdYgApRa/GqfIFRoDMJxpL6+5L6w70pa0zZYuarNuY=`) and
  `tests/content.test.js` pins both files to `index.html`.
- **Brand art, share card and docs.** `public/favicon.svg` is a sunlit cream disc with an
  orange/pink/amber ring and espresso GE monogram; `favicon.ico`, `apple-touch-icon.png`
  (opaque `#FFF7E8`), `icon-192.png` and `icon-512.png` (transparent corners) were rendered
  from it. `scripts/make-og.mjs` now defaults to the light theme and `public/og-image.png`
  was regenerated at 1200 x 630. `docs/screenshot.jpg` and `docs/assistant.jpg` were
  recaptured in the sunlit light theme.
- **Tests and docs:** `tests/theme.test.jsx` expects the sunlit light default, light
  fallback from tampered storage and the new hex parity; `tests/design.test.jsx` keeps the
  five-accent palette and measured contrast guards under the sunlit naming. README, HANDOVER,
  TESTING and ACCESSIBILITY describe the palette, light default, images, harnesses and
  measured ratios.
- **Verified:** `npm test` 275/275 (14 files), `pytest tests/test_api.py` 53/53, `npm audit
  --omit=dev --audit-level=high` 0 vulnerabilities, `npm run build` clean and byte-identical
  across two runs (cache `portfolio-c5427593f6189d29`, 65 dist files, CSS
  `index-GPfobBWJ.css` 113,275 B, JS `index-BhfQ9vBx.js` 339,393 B, lazy
  `ChatPanel-_wVFNhLa.js` 72,893 B, `index.html` 8,464 B, `sw.js` 4,102 B). Local headless
  Chrome against `dist/` with the production CSP and full tier (`fx=3`): `qa-sunlit` 95/95
  checks (fresh-visitor light default under OS dark, theme cycle/persistence, tampered storage,
  measured token contrast, live motion and pointer aura, calm, reduced motion, lite, forced
  colours, print, no-JS fallback, RTL at 390, assets/manifest), `qa-chat` 69/69,
  `qa-projects` 162/162. axe-core found 0 WCAG 2.0/2.1/2.2 A/AA violations in seven views
  (light, dark, OLED, light with chat, Arabic light 390, calm, lite) and 0 `color-contrast-enhanced`
  violations in six; 0 external requests, 0 exceptions, 0 console errors, 0 CSP violations.
  Icons and OG dimensions confirmed with PIL (32 px ICO, 180 px RGB apple-touch, 192/512 px
  RGBA, 1200 x 630 OG).

## Assistant expansion: repository intent, answer links, copy button and contextual follow-ups (29 Dec 2026)

- **Answers now surface their sources.** `chat.js` builds project, recommendation and entity-card
  links from the project's `demo` and `repo` fields via `projectLinks()`: single cards keep the
  existing `proj.open` / `proj.repo` labels, while the projects overview and the new repository list
  use compact `chat.linkDemo` ("Live: {name}") and `chat.linkRepo` ("GitHub: {name}") labels.
  Recommendations for the undated projects now include their public repository, and the projects
  overview links every live demo and repository (17 links across the 12 projects).
- **A `repos` intent.** "GitHub repositories", "public repos", "source code", "your GitHub" and
  translated equivalents route to a dedicated "Public GitHub repositories" answer listing the nine
  repository-bearing projects with their repository links and the GitHub profile link
  (`github.com/GeorgeEkramy`). It sits ahead of `contact` in the intent order, so "github" resolves
  to repositories while "How can I contact you?" stays on contact.
- **Copy any answer.** `ChatPanel.jsx` exports `answerText(result)`, which renders the visible
  title, body, bullets, CV source badge and links as plain text. Every bot message carries a
  `CopyButton` (`contact.copy` / `contact.copied` / `contact.copyFailed`, 1.8 s reset, polite live
  region); `CopyButton` gained optional `className` and `ariaLabel` props instead of duplicating the
  clipboard fallback logic. Copying a projects overview yields both the live URLs and the GitHub
  repository URLs.
- **Richer starters and next questions.** The starter row now offers seven chips (Experience,
  Projects, Public GitHub repositories, Skills, Education, Contact and Recommend a project).
  `withFollowUps()` in `chat.js` keeps the CV depth chip where a passage exists and appends up to
  two related section chips (for example repos → Projects, Contact; a Qestit card → CV detail,
  Projects, Skills) whose labels reuse existing page keys plus `chat.repos`. All chat chips,
  links, header icon buttons and the copy button are at least 44 px targets.
- **Translations.** Three new keys (`chat.repos`, `chat.linkDemo`, `chat.linkRepo`) were added to
  all 29 locale files (262 keys each), keeping `GitHub` in Latin script, preserving `{name}`, and
  using a no-break space before French colons. Existing page keys are reused for follow-up chips.
- **Tests and docs:** `tests/chat.test.js` (29 tests) covers the new repository intent, all project,
  recommendation, card and overview links, the 10-link repository answer and 29-locale key parity;
  `tests/chat-ui.test.jsx` (5 tests) covers `answerText()` formatting, copying a project answer
  with both links and reset, the seven starters, repository-answer follow-ups and sending the next
  question. The suite is now 275 web tests across 14 files and 53 API tests. README, HANDOVER,
  TESTING, CONTRIBUTING and the PR template were updated for 262 keys and 275 tests.
- **Verified:** `npm test` 275/275, `pytest tests/test_api.py` 53/53, `npm audit --omit=dev
  --audit-level=high` 0 vulnerabilities, `npm run build` clean and byte-identical across two runs
  (cache `portfolio-f732345287d44281`, 65 dist files, CSS `index-BzedxR1z.css` 113,234 B, JS
  `index-DwJeizE9.js` 339,461 B, lazy `ChatPanel-_2hFpgfg.js` 72,893 B, `index.html` 8,550 B,
  `sw.js` 4,102 B). Local headless Chrome against `dist/` with the production CSP and full tier
  (`fx=3`): `qa-chat` 69/69 checks, including opening the dialog, greeting, seven localised
  starters, 44 px controls, thinking row, repository answer (9 items, 9 repo links plus profile
  link, safe `target`/`rel`), projects-overview follow-up (12 items, 17 demo/repo links), copying
  the overview to the clipboard (URLs included, "Copied" label, 1.8 s reset), Escape focus
  restore, Arabic RTL at 390 px (flipped launcher, localised answer, no overflow, 44 px controls),
  calm mode (fx=0, zero-delay answer, no pop animation), print hiding the assistant, a 58-cell
  locale matrix (29 locales × 320/390 px with the repository answer, localised starters, answer,
  follow-ups, copy label and zero overflow), axe-core 0 violations (English 1440 with chat open:
  34 passes/1 incomplete WCAG and 52 passes/1 incomplete with best-practice; Arabic 390: 34/1),
  and 0 console errors, exceptions, CSP violations or external requests.

## New public GitHub projects: twelve cards, repo links and an AI & Data filter (28 Dec 2026)

- **Projects grew from five to twelve.** `PROJECTS` in `src/data.js` now carries seven public
  repositories — EarlyLight (`cancer-detection-platform`), PlainChart
  (`medical-paperwork-assistant`), WardWatch (`hospital-early-warning`), Hemoscope
  (`blood-test-screening`), Foresight (`predictive-maintenance-rul`), Sentinel
  (`credit-card-fraud-detection`) and Sara7a — each with a full description (one blurb plus three
  numbered highlights), a `repo`/`repoLabel` GitHub link, a live `demo`/`demoLabel` where one
  exists, stack chips, `contextKey: 'proj.ctxIndependent'` and no `start`/`end` dates. The 3D Audio
  Visualiser and Rick & Morty Platformer gained their public repository links as well; the three
  Red Sea STEM cards remain without links because no public repository exists.
- **Cards and filters.** `Projects.jsx` hides the date row when a project has no `start`, renders the
  live link and a GitHub repository link (with a `Github` icon and `dir="ltr"` URL) in a
  `.project-links` group sized to 44 px targets, and adds a fifth `AI & Data` filter
  (`kind: 'ai'`, label `proj.filterAi`). Web now shows 3 cards, AI & Data 6, Hardware 2, Science 1
  and All 12; print still lists every project and ignores the filter.
- **Translations.** 31 new keys were added to all 29 locale files (259 keys each): `proj.repo`,
  `proj.filterAi`, `proj.ctxIndependent`, and `proj.<id>.blurb` plus `b1`–`b3` for the seven new
  projects. Project titles, stack names and product names (EarlyLight, PlainChart, WardWatch,
  Hemoscope, Foresight, Sentinel, Sara7a) stay in English. No date appears in any description.
- **Assistant and lab consistency.** `dates()` in `chat.js` now returns an empty string for undated
  entries; `projectDoc` and the fit-check corpus read `contextKey` so translated context labels are
  indexed; `entities.js` gains aliases for all seven projects and carries `repo` on project
  entities. The sample fit check now scores 65% in English and 37% in Arabic because the page cites
  twelve projects instead of five.
- **Tests and docs:** `tests/content.test.js` expects 12 projects, allows the `ai` kind and asserts
  every new project's repo URL, label, independent context, bullet count and absence of dates;
  `tests/design.test.jsx` renders `Projects` and checks full descriptions, repo links, demo links
  and missing date rows; `tests/lab.test.js` expects 29 corpus documents and `tests/lab-ui.test.jsx`
  the new 65%/37% scores; the suite is now 270 web tests across 14 files and 53 API tests. README,
  HANDOVER, TESTING, ACCESSIBILITY, CONTRIBUTING and the PR template were updated for twelve
  projects, 259 keys and 270 tests.
- **Verified:** `npm test` 270/270, `pytest tests/test_api.py` 53/53, `npm run build` clean and
  byte-identical across two runs (cache `portfolio-293f56f6a38c87eb`, 65 dist files, CSS
  `index-DyIihWXi.css` 112,740 B, JS `index-URMpsylk.js` 339,302 B, `index.html` 8,550 B, `sw.js`
  4,102 B), `npm audit --omit=dev --audit-level=high` 0 vulnerabilities. Local headless Chrome
  against `dist/` with the production CSP and full tier (`fx=3`): 162/162 checks, including all 12
  cards, both links per project where present, zero date rows on the seven new projects, each
  filter count and status ("Showing 6 of 12"), print with all 12 cards and the filter hidden,
  axe-core 0 violations in English 1440 (WCAG A/AA and with best-practice rules) and Arabic 390,
  a 58-cell locale matrix (29 locales × 320/390 px, AI filter active) with 0 overflowing cards or
  links, a 28-cell width matrix (en/ar/he/fa/ur/ta/de × 320/390/1440/2560) clean before and after
  scrolling, 0 external requests, 0 exceptions, 0 console errors and 0 CSP violations.

## Prism-joy theme: five accents, layered motion and regenerated brand art (26 Dec 2026)

- **The page was monochrome.** One blue accent on grey/black ground read as muted and serious
  rather than colourful and premium. Each theme now defines five accents (`--a` violet, `--b` pink,
  `--c` amber, `--d` teal, `--e` lime) plus `--grad-text`, `--grad-btn`, `--rainbow` and
  `--rainbow-conic`, with deep-violet grounds on dark (`#120a2e`), black on OLED and warm white
  (`#fbf6ff`) on light. Dark/OLED primary buttons use a pastel violet-pink-amber gradient with dark
  ink; light uses a deep violet-crimson-violet gradient with white ink. `theme-color` now reads
  `#120A2E` / `#FBF6FF` / `#000000` in `index.html`, `src/hooks/useTheme.js` and
  `public/site.webmanifest`; the hashed pre-paint script was recomputed and updated in both
  `vercel.json` and `public/_headers` (`sha256-DYEo9901F0DZlp5WaNs9egGT4ozZRP9Y+YFORi4lSko=`).
- **Layered decorative motion (all `aria-hidden`, no new strings, no new dependency).** The hero
  aurora gains two counter-rotating conic ribbons, two extra colour blobs (five total) and fourteen
  deterministic floating confetti pieces; the app shell gains a pointer-following cursor aura driven
  by the shared `--lxn`/`--lyn` light vector; sections gain breathing two-colour orbs that change
  per section; kickers, counters, mini titles and the serif hero accent flow through a gradient
  text clip; the progress bar, brand mark and footer rule become a moving rainbow; ticker dots
  cycle the five accents; cards and panels get a shimmering gradient border ring and coloured
  hover glow; primary buttons flow and sweep a sheen; project art adds a rotating conic light,
  pulsing coloured rings and a multi-colour equaliser; the timeline and credential marks get
  rainbow gradients; the contact panel and assistant launcher gain rotating conic glow. The
  assistant panel heading is now a plain `div.chat-head` instead of a nested `<header>`, so opening
  the assistant no longer adds a second banner landmark (axe best-practice `landmark-unique` and
  `landmark-no-duplicate-banner` are clean).
- **Safeguards.** Calm mode (`html[data-fx='0']`) and `prefers-reduced-motion` stop every new
  animation and hide the pointer aura; the lite tier (`data-fx='1'`) drops the aura, confetti
  motion, ribbons and the second orb; `forced-colors` restores CanvasText and hides decoration;
  print hides every orb, aura, confetti, ring and pseudo-element and resets gradient text to ink.
  Section orbs are clipped with `overflow-x: clip` so the inline-start bleed cannot widen the page
  under RTL. The section orbs, hero decoration and serif accent keep logical properties.
- **Brand art.** `public/favicon.svg` now carries the prism gradient on `#120A2E`; `icon-192.png`,
  `icon-512.png`, opaque `apple-touch-icon.png` and `favicon.ico` were re-rendered from it, and
  `public/og-image.png` (1200 x 630) was regenerated from the built site with `scripts/make-og.mjs`;
  `docs/screenshot.jpg` and `docs/assistant.jpg` were recaptured from the new theme.
- **Tests:** `tests/design.test.jsx` adds five guards (five distinct accents and per-theme gradient
  stops, measured WCAG contrast for text, links, buttons and every gradient stop, decorative
  `aria-hidden` aurora/confetti/cursor aura, the calm-mode stop list and section clipping, and the
  lite/reduced-motion/forced-colours/print fallbacks); `tests/theme.test.jsx` adds one guard keeping
  the inline `theme-color` values, meta tag, React hook and manifest in sync; design tests 8 → 13 and
  theme tests 3 → 4, the suite is now 268 web tests across 14 files and 53 API tests.
- **Verified:** `npm test` 268/268, `pytest tests/test_api.py` 53/53, `npm run build` clean and
  byte-identical across two runs (cache `portfolio-ae3c4bffff50b972`, 65 dist files, CSS
  `index-BPSbs4y_.css` 112,577 B, JS `index-Dtb5wvl1.js` 330,660 B, `index.html` 8,550 B, `sw.js`
  4,102 B), `npm audit --omit=dev --audit-level=high` 0 vulnerabilities. Local headless Chrome
  against `dist/` with the production CSP: full tier (`fx=3`) rendered dark, light and OLED with
  every new animation running and the pointer aura moving (`--lxn -0.204`, aura left edge
  712.5 → 567.1 px); calm, reduced-motion and lite states settled with counters at 5/7/3 and zero
  unrevealed sections; print showed white paper, ink accent, five projects and hidden decoration;
  Arabic OLED at 390 px stayed `dir="rtl"` with 390 px scroll width and a 28-cell overflow matrix
  (en/ar/he/fa/ur/ta/de x 320/390/1440/2560) found no overflow before or after scrolling. axe-core
  WCAG 2.0/2.1/2.2 A and AA: 0 violations in five views (dark, light, dark with assistant open,
  light calm, Arabic OLED 390); every new text/button token pair was measured analytically and
  stays at 7.0:1 or higher (`tests/design.test.jsx`). 0 external requests, 0 exceptions, 0 console
  errors, 0 CSP violations.

## Scroll progress bar recalculates after layout height changes (20 Dec 2026)

- **The bar went stale when the page height changed without scrolling.** `useScrollProgress` in
  `src/hooks/useMotion.js` only measured `scrollHeight - innerHeight` on `scroll` and `resize`, so
  a language switch or any other layout-height change left `scaleX(scrollY / max)` at the old
  ratio until the visitor scrolled again. In local headless Chrome the English 40% ratio
  (`scaleX(0.399969)`, `scrollY` 5,218) stayed fixed while German grew the page to 14,224 px
  (expected 0.388852) and Arabic measured 13,527 px (expected 0.410156); a 1 px scroll finally
  moved the bar to `scaleX(0.410234)`.
- **Fixed:** the hook now observes `document.body` with a `ResizeObserver` when available and
  schedules the same single rAF update through the existing coalescing path; the `scroll` and
  `resize` listeners remain as fallback and everything (observer, listeners, pending frame) is
  disconnected on unmount.
- **Tests:** `tests/motion.test.js` adds four cases covering the mount ratio and one-frame scroll
  burst, recalculation after an observer height change with scroll fixed (and still one frame),
  the resize-listener fallback, and unmount cleanup; motion tests 7 → 11, suite 262 web tests
  across 14 files.
- **Verified:** `npm test` 262/262, `pytest tests/test_api.py` 53/53, `npm run build` clean and
  byte-identical across two runs, `npm audit --omit=dev --audit-level=high` 0 vulnerabilities;
  local headless Chrome against `dist/` with the production CSP confirmed the bar updates after
  the English → German → Arabic switches without scrolling (ratios match each new maximum) and
  keeps following scroll, with 0 console errors and 0 CSP violations; deployed and smoke-checked.

## Neural playground accepts touch, pointer and keyboard input (20 Dec 2026)

- **Class B was unreachable on touch, and the canvas was mouse-only.** `NeuralPlayground`
  read `event.shiftKey` on the canvas click to choose between class A and class B, so a tap on a
  phone or tablet could only ever add class A points. The canvas was also `aria-hidden`, not
  focusable and had no key handler, so keyboard-only visitors could not place any points; the hint
  told everyone to shift-click.
- **Fixed:** a labelled **Point class** control now offers pressed-state **Class A** and **Class B**
  buttons that choose the class for pointer taps and clicks, while holding Shift still adds the
  other class. The canvas is a focusable `role="application"` region labelled and described by the
  translated hint: Arrow keys move a visible keyboard cursor in 10% steps clamped to the unit
  square, Enter or Space adds a point of the selected class, Shift+Enter or Shift+Space adds the
  other class, key repeat is ignored, and pointer clicks leave the cursor at the click point with
  the keyboard ring hidden. A new `.lab-canvas:focus-visible` outline and `.class-btn` styles
  match the existing 44 px targets and selected states.
- **Locales:** `lab.nn.hint` was rewritten for tap/click plus Shift in all 29 locales, and four keys
  were added — `lab.nn.pointClass`, `lab.nn.classA`, `lab.nn.classB` and `lab.nn.canvas`
  (29 files, 224 → 228 keys each; French keeps its non-breaking space).
- **Tests:** `tests/lab-ui.test.jsx` adds three cases — the labelled class toggle and described
  focusable canvas contract, keyboard placement with the selected class, Shift for the other class
  and ignored key repeat, and pointer placement with the selected class and Shift for the other;
  lab component tests 26 → 29, now 258 web tests across 14 files and 53 API tests.
- **Verified:** 258 web tests across 14 files and 53 API tests pass; `npm audit --omit=dev
  --audit-level=high` reports 0 vulnerabilities; two consecutive builds are byte-identical
  (`portfolio-bb78fbca175d2196`, bundle `assets/index-BVA2mo3z.js` 329,898 bytes, CSS
  `assets/index-0gJzEGlg.css` 77,006 bytes, `index.html` 8,550 bytes, `sw.js` 4,102 bytes, vCard
  374 bytes); local headless Chrome against `dist/` with the production CSP verified the class
  toggle, keyboard placement with Arrow/Enter/Space/Shift and no key-repeat flooding, pointer
  placement with selected and Shift classes, touch tap at 390 px, 320/768/1440 layout with 44 px
  buttons and no overflow, Arabic RTL labels at 390 px, and a targeted axe run with 0 violations,
  0 incomplete and 17 passes; 0 external requests, 0 exceptions, 0 console errors, 0 CSP
  violations; production deployed and smoke-checked.

## Neural playground metrics are measured before training and at every stop (20 Dec 2026)

- **Initial metrics were hard-coded zeros.** `NeuralPlayground` initialised its stats to
  `{ epoch: 0, loss: 0, acc: 0 }`, so before any interaction the panel showed `Loss 0.000`,
  `Accuracy 0%` and the screen-reader summary "accuracy 0%" even though the untrained seeded
  network on the default XOR set measures loss `1.050` and accuracy `50%`.
- **Stopping lost the last frames.** The run loop only copied measurements to state about
  every 120 ms, and pausing or having calm mode stop the loop cancelled the animation frame
  without a final measurement. Pausing six steps in still showed epoch `0` with the
  untrained loss and accuracy.
- **Fixed:** one `readStats(net, points, epoch)` helper now measures initial state lazily
  from the seeded net and default points and is used by reset, the calm batch, point adds,
  the running flush and two new stop paths: pausing and calm mode stopping a running loop
  each flush the measurement before stopping. No new locale keys or dependencies.
- **Tests:** `tests/lab-ui.test.jsx` adds three cases — measured first paint, pause between
  the 120 ms flushes after six steps (epoch `6`, loss `0.470`, accuracy `100%`), and calm
  mode stopping after one frame (epoch `3`, loss `0.590`, accuracy `70%`); lab component
  tests 23 → 26, the suite is now 255 web tests across 14 files and 53 API tests.
- **Verified:** 255 web tests across 14 files and 53 API tests pass; two consecutive builds
  are byte-identical (`portfolio-cc0816cd708a57cf`, bundle `index-DioJd5QC.js` 328,172
  bytes, CSS `index-DxRMmaSH.css` 76,378 bytes, `index.html` 8,550 bytes, vCard 374 bytes);
  local headless Chrome against `dist/` with the production CSP showed the initial
  `0 / 1.050 / 50%` and `accuracy 50%` summary, the paused `6 / 0.470 / 100%`, reset back
  to `0 / 1.050 / 50%`, and the footer Reduce motion control stopping a run at
  `3 / 0.590 / 70%` with the summary updated; 0 external requests, 0 exceptions, 0 console
  errors, 0 CSP violations; production deployed and smoke-checked.

## Copy buttons report real success or failure (20 Dec 2026)

- **"Copied" appeared even when nothing was copied.** `CopyButton` always set `done = true`
  after trying `navigator.clipboard.writeText` and, when that rejected, the temporary-textarea
  `document.execCommand('copy')` fallback. It ignored `execCommand`'s boolean return and let
  errors fall through, so when both paths failed (no clipboard permission, unsupported browser,
  false return) the contact rows and form fallback still showed the check icon and "Copied".
  The temporary textarea also survived if `execCommand` threw.
- **Fixed:** the button now tracks `idle`, `copied` and `failed`. It reports `copied` only when
  the async clipboard write resolves or `execCommand('copy')` returns exactly `true`, removes
  the textarea in a `finally`, and on failure shows the new localized `contact.copyFailed`
  label with an alert icon and `.is-failed` styling for 1.8 s before resetting. A missing
  clipboard API is never treated as success. The key is translated in all 29 locales (224 keys
  each).
- **Tests:** `tests/contact.test.jsx` adds four copy-button cases — async clipboard success,
  legacy fallback success, both paths failing with cleanup and reset, and missing clipboard
  plus throwing `execCommand` (contact form tests 55 → 59); the suite is now 252 web tests
  across 14 files and 53 API tests.
- **Verified:** 252 web tests across 14 files and 53 API tests pass; two consecutive builds are
  byte-identical (`portfolio-a633e6149437a2ed`, bundle `index-DBXXvcMj.js` 328,141 bytes, CSS
  `index-DxRMmaSH.css` 76,378 bytes, `index.html` 8,550 bytes, vCard 374 bytes); local headless
  Chrome against `dist/` with the production CSP showed the English failure label, alert icon,
  `.is-failed` state and 1.8 s reset when both paths fail, `Copied` for async success and the
  legacy `execCommand` path, and the Arabic `تعذّر النسخ` failure label under `dir="rtl"` with
  the `نسخ` reset, no horizontal overflow, no stray textarea, 0 external requests, 0 exceptions,
  0 console errors and 0 CSP violations; production deployed and smoke-checked.

## Contact form works under StrictMode (20 Dec 2026)

- **The form stuck on "Sending your message…" in development.** `ContactForm` tracked mount
  state in `alive = useRef(true)` and set it `false` in the mount effect's cleanup, but never
  reset it when the effect ran again. React StrictMode (enabled in `src/main.jsx`, so active in
  every `npm run dev` session) runs setup → cleanup → setup on mount, leaving `alive.current`
  permanently `false`. A valid submit sent the request and got `202`, then returned early before
  clearing `sending` or opening the draft fallback, and the mailto timeout callback was
  suppressed too. Production builds run the effect once; development and any future remount
  semantics were broken.
- **Fixed:** the effect setup now sets `alive.current = true` before returning its cleanup.
- **Tests:** `tests/contact.test.jsx` adds a `<StrictMode>` wrapper and two regression tests:
  a mocked `202` sends once, shows `form.sent`, clears the form and re-enables the button; an
  offline submit opens one mailto draft and then shows the fallback address and warning style
  (55 contact tests). The suite is now 248 web tests across 14 files and 53 API tests.
- **Verified:** 248 web tests across 14 files and 53 API tests pass; two consecutive builds are
  byte-identical (`portfolio-149b4ee8a36ba927`, bundle `index-BvvVDOF2.js`, CSS
  `index-BYWl2Ukq.css`, `index.html` 8,550 bytes, vCard 374 bytes). Local headless Chrome
  against the Vite dev server (where StrictMode is active) submitted a valid message: the
  dev-server `/api/contact` 404 moved the status from sending to "Opening your email app", then
  to the honest fallback with `georgedevv@gmail.com` and the Copy button, with the submit button
  re-enabled, zero horizontal overflow, zero external HTTP requests, zero exceptions and zero
  console errors; against `dist/` with the production CSP, 9 sections render, the same fallback
  completes, and there are zero console errors and zero CSP violations. Production deployed and
  smoke-checked.

## Every API response carries the full security header set (18 Dec 2026)

- **Early rejections and unhandled 500s missed three hardening headers.** The `guard` middleware
  added `nosniff`, `no-referrer`, `no-store`, the `default-src 'none'` CSP and
  `Cross-Origin-Resource-Policy: same-origin` only after `call_next`. Requests rejected before
  that (wrong content type, oversized body, missing/odd length, forbidden origin) and an
  unhandled exception never reached that step, so `400`, `403`, `411`, `413`, `415` and `500`
  returned only `X-Content-Type-Options` and `Cache-Control`. `SECURITY.md` promised the full
  set on API responses.
- **Fixed:** the five headers now live once in `SECURITY_HEADERS`; `_error()` copies them for
  every error response and the middleware applies the same mapping to routed responses. Status
  codes, envelopes, validation, throttling and delivery behaviour are unchanged.
- **Tests:** `tests/test_api.py` adds a header assertion helper, an integration test over
  `403`/`415`/`413`/`500` against the real app, and a helper test covering `400`/`403`/`411`/
  `413`/`415`/`500` plus `Retry-After` on `429` (53 API tests, 246 web tests unchanged).
- **Verified:** 246 web tests across 14 files and 53 API tests pass; `npm run build` clean with
  two consecutive builds byte-identical; `npm audit --omit=dev --audit-level=high` reports 0
  vulnerabilities; headers exercised over HTTP against the FastAPI app; production deployed and
  smoke-checked.

## Fit check follows a language switch (17 Dec 2026)

- **A checked result stayed in the old language.** `FitCheck` rebuilt its page corpus when the
  locale changed, but the result was stored separately in state. After switching language the
  headings updated while the score (55% instead of 30% for the sample advert in Arabic), the
  English evidence title "AI & machine learning" and the old gaps stayed on screen.
- **Fixed:** the checked text is stored separately and the result is derived from it and the
  current corpus with `useMemo`. A language switch re-scores the same description against the
  visible page and refreshes evidence titles and gaps; editing, loading the sample or clearing
  still resets the result.
- **Tests:** `tests/lab-ui.test.jsx` adds a language-switch test asserting the score, evidence
  title and gaps refresh while the description stays in the textarea (23 lab component tests). The
  suite is now 246 web tests across 14 files and 51 API tests.
- **Verified:** 246 web tests across 14 files and 51 API tests pass; two consecutive builds are
  byte-identical (`portfolio-7db4edec20303cfd`, bundle `index-DX7UFFbw.js`, CSS
  `index-BYWl2Ukq.css`, `index.html` 8,550 bytes, vCard 374 bytes); local headless Chrome against
  the built preview with the production CSP verified the English 55% result re-scoring to 30% in
  Arabic with the Arabic skill title, new gaps, preserved text, zero horizontal overflow, zero
  external requests and zero runtime/CSP errors; production deployed and smoke-checked.

## Contact controls are checked before trimming on both sides (17 Dec 2026)

- **Edge controls could slip through, and the two sides disagreed.** The Pydantic model set
  `str_strip_whitespace=True` and `_clean()` called `.strip()` before the control regex, so
  `"Ada\x1c"` and `"Ada\x0b"` were stripped to a valid name and accepted even though the
  endpoint says single-line fields reject every control. Python `strip()` also removes
  `\x1c-\x1f` and `\x85` (NEL) while JavaScript `trim()` removes `\ufeff` (BOM), C1 controls
  (`\x80-\x9f`) were not covered, and the client trimmed before checking. That let the browser
  and endpoint accept and reject different edge controls and internal NEL/BOM.
- **Fixed:** the model no longer auto-strips; the `company` honeypot validator trims its own
  whitespace so a whitespace-only honeypot still counts as empty. Both sides check the raw value
  first (after CRLF→LF for messages) with a control set of C0, DEL, C1 and BOM; single-line
  fields reject every control, and multiline allows only tab and newline. Ordinary surrounding
  whitespace is trimmed only after that check, and length, email shape, posting and drafting use
  the trimmed values.
- **Tests:** `tests/contact.test.jsx` adds 15 edge-control cases and a whitespace-trimming case
  (53 contact tests); `tests/test_api.py` adds 17 edge-control cases, a whitespace-trimming
  contract and a whitespace-only honeypot regression (51 API tests). The suite is now 245 web
  tests across 14 files and 51 API tests.
- **Verified:** 245 web tests across 14 files and 51 API tests pass; two consecutive builds are
  byte-identical (`portfolio-304e3f2d2bc2c329`, bundle `index-Bg9UecqM.js`, CSS
  `index-BYWl2Ukq.css`, `index.html` 8,550 bytes, vCard 374 bytes); local Chrome probe verified
  edge BOM/VT/NEL rejections with 0 requests and 0 attempts, trimmed posting of padded values,
  Arabic RTL control errors with zero overflow, and zero runtime/CSP errors; production deployed
  and smoke-checked.

## Contact form counts Unicode code points like the API (17 Dec 2026)

- **The browser and the API disagreed on emoji and other astral characters.** `ContactForm` used
  `String#length` (UTF-16 code units) while Python `len()` counts code points, and the client email
  regex quantifiers counted UTF-16 units too. A 1-emoji name or 10-emoji message passed the browser
  minimums and was then rejected with 422; a 41-emoji name or 1001-emoji message was rejected in
  the browser though the API accepts it; a 33-emoji email local part was rejected only in the
  browser.
- **Fixed:** contact length checks use `Array.from(value).length`, and the email shape is checked
  over code points with the same local 1–64, domain-dot 1–190 + suffix 2–24, total 5–254 rules.
- **Tests:** `tests/contact.test.jsx` adds short astral minimum cases and an accepted 41-emoji name,
  33-emoji local part and 1001-emoji message (37 contact tests); `tests/test_api.py` locks the
  corresponding code-point contract and its helper now sends raw UTF-8 JSON like the browser (32
  API tests). The suite is now 229 web tests across 14 files and 32 API tests.
- **Verified:** 229 web tests across 14 files and 32 API tests pass; two consecutive builds are
  byte-identical (`portfolio-14c003b3d253dc23`, bundle `index-B5jUv70V.js`, `index.html` 8,550
  bytes, vCard 374 bytes); local Chrome probe verified astral minimums blocked with 0 requests,
  astral inputs at the API limits posted intact, Arabic RTL errors with zero overflow, and zero
  runtime/CSP errors; production deployed and smoke-checked.

## Contact form errors follow language switches and clear when fixed (17 Dec 2026)

- **Two stale contact form states.** Field errors were stored as already-translated strings in
  `ContactForm`, so after a language switch the summary followed the new language while name, email
  and message errors stayed in the old one until the visitor edited or resubmitted. Typing cleared a
  field error, but the "Please fix the highlighted fields" summary stayed even after the last
  invalid field was corrected.
- **Fixed:** field validation now returns descriptors (`{ key, vars }`, including the 422/413
  server-error mapping) rendered through `t()` at render time. Editing away the last field error
  clears the error summary; other statuses are untouched.
- **Tests:** `tests/contact.test.jsx` adds two tests: errors and summary re-translate from `ar.json`
  after a language switch, and the summary disappears once all invalid fields are fixed (35 contact
  tests). The suite is now 227 web tests across 14 files and 31 API tests.
- **Verified:** 227 web tests across 14 files and 31 API tests pass; two consecutive builds are
  byte-identical (`portfolio-9d18c5223ed2a776`, bundle `index-DVrv7z-R.js`, `index.html` 8,550
  bytes, vCard 374 bytes); local Chrome probe verified English errors re-render from Arabic in RTL
  with zero overflow, fixing all fields clears the summary with zero API calls, and a mocked 422
  email error re-translates after a language switch with zero runtime/CSP errors; production
  deployed and smoke-checked.

## Contact throttle matches the API and the copy (17 Dec 2026)

- **The client and server disagreed on the contact throttle.** `ContactForm` allowed 3 attempts
  per 15 minutes while `api/index.py` defaults to 5 per 10 minutes (`Retry-After` up to 600 s).
  The local guard blocked the fourth message for 15 minutes even though the endpoint would have
  accepted it, and a server 429 told the visitor to wait 15 minutes when the API window was 10.
- **Fixed:** aligned the client guard with the API (`CONTACT_LIMIT = 5`, `CONTACT_WINDOW = 10 * 60 *
  1000`), rewrote `form.rate` in all 29 locales from 15 to 10 minutes (including native numerals,
  223 keys each), and updated the README, HANDOVER, ACCESSIBILITY and TESTING throttle notes.
- **Tests:** `tests/contact.test.jsx` now asserts the 5-per-10-minute client guard, the 10-minute
  expiry and the updated copy; `tests/test_api.py` adds a test locking the default 5-per-10-minute
  contract and `Retry-After <= 600`; `tests/content.test.js` guards the client constants, API
  default/window, `.env.example` and all 29 `form.rate` values against drift. The suite is now 225
  web tests across 14 files and 31 API tests.
- **Verified:** 225 web tests across 14 files and 31 API tests pass; two consecutive builds are
  byte-identical (`portfolio-9bb165323575271d`, bundle `index-Bq1-19g9.js`, `index.html` 8,550
  bytes, vCard 374 bytes); local Chrome probe verified five accepted submissions, a blocked sixth
  with the English 10-minute copy and no sixth request, and the Arabic 429 copy in RTL with zero
  overflow and zero runtime/CSP errors; production deployed and smoke-checked.

## Contact form validation matches the API (17 Dec 2026)

- **The browser and the endpoint disagreed about valid input.** The form checked only minimum
  lengths and a loose email regex, so over-long names, emails and messages, over-long email
  local parts or TLDs, and control characters were posted, rejected by `/api/contact` with 422,
  and then silently treated as "delivery unavailable" with a mailto draft. The local attempt
  was consumed even though the API rejected the request before its throttle.
- **Fixed:** `ContactForm` now mirrors the API's name 2–80, email 5–254 (1–64 local, 1–190
  domain, 2–24 TLD) and message 20–2000 rules plus control-character checks before any request.
  A 422 maps the returned field names to field errors, focuses the first invalid field, shows
  the summary, opens no draft and rolls the local attempt back; a 413 becomes a message-too-long
  error. CRLF in a message is normalised to LF in the browser, the API payload and the draft.
- **API:** `api/index.py` now normalises CRLF to LF before the control-character check in
  `valid_message`, so Windows-style line endings are accepted while a bare CR is still rejected.
- **Locales and docs:** added `form.err.long` (with `{max}`) and `form.err.control` to all 29
  locale files (223 keys each); updated ACCESSIBILITY, README and HANDOVER contact notes.
- **Tests:** `tests/contact.test.jsx` adds five tests for client upper limits, API email shape,
  control characters and CRLF normalisation, 422 field mapping with rollback, and 413 handling;
  `tests/test_api.py` adds two tests for CRLF normalisation and bare-CR rejection. The suite is
  now 224 web tests across 14 files and 30 API tests.
- **Verified:** 224 web tests across 14 files and 30 API tests pass; two consecutive builds are
  byte-identical (`portfolio-393f9195be040c43`, bundle `index-CvgJP_zr.js`, `index.html` 8,550
  bytes, vCard 374 bytes); local Chrome probe verified the new limits, control-character error,
  CRLF payload, 422/413 handling without drafts or consumed attempts, and the Arabic RTL
  long-field error with zero overflow and zero runtime/CSP errors; production deployed and
  smoke-checked.

## Contact form copy matches direct delivery and fallback (17 Dec 2026)

- **The form still described the mailto-only prototype.** `ContactForm` posts to
  `/api/contact` and shows "Message sent" when delivery is configured, falling back to a
  mailto draft otherwise, but `form.note` in all 29 locales said nothing was sent from the
  site, the submit button said "Compose email" and `form.rate` talked about drafts. The
  corresponding `ACCESSIBILITY.md` rows repeated the same draft-only claim.
- **Fixed:** rewrote `form.note`, `form.send` ("Send message") and `form.rate` in all 29
  locale files so they describe direct delivery when the mail service is available, the
  draft fallback otherwise, and that message content is not stored on the site. Keys and
  placeholders are unchanged (221 keys per locale). Updated `ACCESSIBILITY.md` rows 2.2.1,
  3.3.2, 3.3.4 and 3.3.6, and the contact notes in README and HANDOVER.
- **Tests:** `tests/contact.test.jsx` adds a copy guard asserting the rendered note names
  both paths, the button is "Send message" and the rate copy no longer mentions drafts. The
  suite is now 219 tests across 14 files; the docs and doc guard agree on the new counts.
- **Verified:** 219 web tests across 14 files and 28 API tests pass; two consecutive builds
  are byte-identical (`portfolio-d91ad0b6489963fe`, bundle `index-DkijR02m.js`, `index.html`
  8,550 bytes, vCard 374 bytes); local Chrome probe verified the English and Arabic RTL
  copy, rate status, zero overflow and zero runtime/CSP errors; production deployed and
  smoke-checked.

## Calm mode takes effect immediately (17 Dec 2026)

- **The Reduce motion control only stopped CSS animations.** The hero `Counter`s read
  `prefers-reduced-motion` once at mount, so the footer control, a stored `ge-motion=off`
  preference and a mid-count switch were ignored. Running Lab loops (`NeuralPlayground`
  training, the `DriftWatch` interval and `CartPole` physics) kept going after calm mode was
  turned on, and Drift Watch Start still streamed instead of jumping to the last sample.
- **Fixed:** `useCalm()` in `src/hooks/useMotion.js` subscribes to the shared motion store and
  treats `data-fx="0"`, `userOff`, tier 0 and the OS query as calm. `Counter` snaps to its
  final value and cancels its animation frame; it never replays once settled. The three
  animated Lab tools stop their loop, interval or physics run immediately when calm mode is
  toggled, and Drift Watch Start jumps to sample 240 in calm mode.
- **Tests:** `tests/design.test.jsx` adds two counter tests (footer toggle snap and no replay,
  OS preference at mount) and `tests/lab-ui.test.jsx` adds four (one per animated lab tool
  stopping mid-run, plus Drift Watch calm Start). The suite is now 218 tests across 14 files;
  the docs and doc guard agree on the new counts.
- **Verified:** 218 web tests across 14 files and 28 API tests pass; two consecutive builds
  are byte-identical (`portfolio-59268b4650701ad1`, bundle `index-DyP8PMZ9.js`, `index.html`
  8,550 bytes, vCard 374 bytes); production deployed and smoke-checked.

## Assistant answers stay in the language on screen (17 Dec 2026)

- **A language switch could let an old answer leak into the new transcript.** `ChatPanel`
  answers on a 320 ms timer whose closure holds the old `t` and assistant. Changing the language
  reset the transcript and busy state but left that timer running, so the old answer could be
  appended after the fresh greeting in the new language.
- **Fixed:** the language-change effect now clears the pending timer before resetting the
  greeting and busy state.
- **Tests:** new `tests/chat-ui.test.jsx` (3 tests) covers opening from the launcher, the
  greeting and delayed answer, Escape returning focus to the launcher, Start over clearing the
  transcript and draft, and a language switch cancelling a pending answer. The suite is now
  212 tests across 14 files; the docs and doc guard agree on the new counts.
- **Verified:** 212 web tests across 14 files and 28 API tests pass; two consecutive builds
  are byte-identical (`portfolio-81c63700b1f9fe06`, bundle `index-DtN-b6oz.js`, `index.html`
  8,550 bytes, vCard 374 bytes); production deployed and smoke-checked.

## Language switches are truthful now (17 Dec 2026)

- **A failed locale chunk made the page claim a language it was not showing.**
  `loadMessages()` caught a failed lazy import and returned English, but `setLang()` still
  wrote `localStorage` before the import resolved and committed the requested code. A blocked
  or missing chunk therefore displayed English copy under `<html lang="ar" dir="rtl">` with
  the Arabic button pressed, and reloading repeated the mismatch because the stored choice
  failed again. Rapid switches could also let an earlier, slower chunk overwrite the newest
  selection.
- **Fixed:** locale loading now lives in `createLocaleStore()`: successful chunks are cached,
  concurrent loads for one locale share one import, and failures resolve to `null` without
  caching so a later visit retries. `I18nProvider` commits strings, `<html lang>/<dir>`,
  `localStorage` and cross-tab sync only when the latest request actually loaded. A stored
  initial language that cannot load falls back to English as the effective language while
  keeping the stored preference; a failed manual switch or sync keeps the current language
  untouched and persists nothing.
- **Tests:** `tests/i18n.test.jsx` (now 15 tests) covers cache/dedupe, failure/retry,
  out-of-order switches, failed manual switch, failed stored language on boot and an
  unavailable cross-tab language. The docs also stop referring to a separate "RTL list" or
  `ALL_SECTIONS`, which did not exist: direction lives on each `LANGUAGES` entry and the
  exported list is `SECTIONS`.
- **Verified:** 209 web tests across 13 files and 28 API tests pass; two consecutive builds
  are byte-identical (`portfolio-ce730fa847405346`, bundle `index-DOs70EYA.js`, `index.html`
  8,550 bytes, vCard 374 bytes); production deployed and browser/CSP smoke passed.

## Line endings are pinned now (17 Dec 2026)

- **Windows checkouts built different bytes from production.** There was no `.gitattributes`,
  so a Windows checkout was CRLF while the repo blobs and Linux CI/Vercel were LF.
  `public/george-ekramy.vcf` was 386 bytes locally and 374 bytes in production, and a local
  build of `9337094` produced worker cache `portfolio-0f9415f3e1674f45` (`index.html` 8,678
  bytes) while production built the same commit as `portfolio-3c186d61b81d0a3f`
  (`index.html` 8,550 bytes).
- **Fixed:** `.gitattributes` now checks out every text file with LF (`* text=auto eol=lf`) and
  marks pdf, docx, png, ico, jpg/jpeg, webp, gif and woff/woff2 as `binary` so Git never
  converts them. The tracked working tree was re-checked out as LF. The earlier CRLF-safe CSP
  hash snippet and doc guards stay as belt and braces.
- **Guard:** `tests/content.test.js` (now 19 tests) requires the `.gitattributes` LF and binary
  rules and asserts the served vCard is LF.
- **Verified:** on the LF checkout, two consecutive `npm run build` runs produce byte-identical
  `dist/index.html` and `dist/sw.js` with cache `portfolio-3c186d61b81d0a3f` and a 374-byte
  vCard, matching production for the same commit; 203 web tests across 13 files and 28 API
  tests pass.

## Builds are byte-identical now (16 Dec 2026)

- **Font preload links swapped order between builds.** `preloadFonts` in `vite.config.js`
  iterated `Object.keys(ctx.bundle)`, whose order varies between Rollup builds, so two
  `npm run build` runs on unchanged source wrote the Inter and JetBrains Mono preload links in
  opposite orders. `index.html` is part of the service worker's content hash, so the cache
  name also alternated (`portfolio-0f9415f3e1674f45` vs `portfolio-3efa074a92cf45f5`).
  The plugin now lives in `scripts/preload-fonts.mjs` and sorts the matched filenames.
- **Guard:** `tests/meta.test.js` (now 10 tests) runs the plugin with the bundle keys in
  opposite orders, requires identical HTML, the two sorted Latin font links and no other
  preloads.
- **Verified:** two consecutive `npm run build` runs produce byte-identical `dist/index.html`
  and `dist/sw.js` under `portfolio-0f9415f3e1674f45`; 202 web tests across 13 files and 28 API
  tests pass; bundle unchanged (`index-D5vaVTET.js`).

## CV and vCard downloads now work offline (16 Dec 2026)

- **The worker skipped the two downloads.** `dist/sw.js` precached the page, icons, manifest and
  `assets/*`, but not `George_Ekramy_CV.pdf` or `george-ekramy.vcf`, so Download CV and Save
  contact failed offline. Both are now in the worker's core precache list (60 files).
- **A download click no longer poisons the cached page.** A `<a download>` click arrives as a
  navigation; the network-first handler was caching every successful navigation under
  `/index.html`, so an online CV click replaced the offline page with the PDF. Only `/` and
  `/index.html` refresh the cached shell now, and offline navigations fall back to the exact
  cached file before the page fallback.
- **Chrome's download manager bypasses service workers.** Even with the PDF cached, an
  offline click never reached the worker (verified over CDP). `src/offline-downloads.js` now
  intercepts same-origin `<a download>` clicks when `navigator.onLine` is false and saves the
  cached bytes as a blob with the original filename; online clicks keep the native download.
- **Guards:** the service-worker test now requires the CV and vCard in the precache list, a new
  simulation test in `tests/content.test.js` drives the generated worker online and offline
  (download navigation does not replace `index.html`; cached PDF/vCard served offline; `/api/`
  untouched), and `tests/offline-downloads.test.js` covers the click handler. 201 web tests
  across 13 files and 28 API tests pass.
- **Verified:** built site with the production CSP in headless Chrome, real offline emulation:
  reload renders from cache; offline Download CV saves the 126,610-byte PDF and Save contact
  saves the 386-byte vCard intact; online clicks still complete natively; 0 failed requests and
  0 console errors. Bundle `index-D5vaVTET.js`.

## The CSP hash cannot silently drift (16 Dec 2026)

- **The documented hash command was wrong on Windows.** `README.md` and `public/_headers`
  hashed the raw inline script; with a CRLF checkout that printed
  `sha256-wYFjbHn…`, while browsers hash the LF-normalised text and the files pin
  `sha256-Z1m4zpE…`. Following the README on the development machine would have replaced the
  working hash and blocked the pre-paint theme script. Both snippets now normalise `\r\n` first
  and say why.
- **The hash and the security headers are guarded.** `tests/content.test.js` recomputes the
  LF-normalised hash from `index.html`, requires exactly one inline script, asserts the hash is
  pinned in `vercel.json` and `public/_headers`, and requires the `/*` security headers (CSP,
  nosniff, frame options, referrer policy, permissions policy, COOP, HSTS) to match between the
  two files. The old parity test only compared `Cache-Control`.
- **Verified:** changing either pinned hash, or one security header, fails the test; 197 web
  tests across 12 files and 28 API tests pass, and the build is unchanged
  (`index-kc_FuyyG.js`).

## The page actually works offline (16 Dec 2026)

- **A claim without a service worker.** README said "the page works offline after the first
  load", but no worker existed: in headless Chrome a production load followed by an offline
  reload returned `net::ERR_INTERNET_DISCONNECTED`. Now `npm run build` ends with
  `scripts/build-sw.mjs`, which writes `dist/sw.js` from a content hash of the precached shell
  (`index.html`, icons, manifest, every `assets/*` file), and `src/main.jsx` registers it in
  production only.
- **Same-origin, current, and honest about `/api/`.** Navigations are network-first with a
  cached `index.html` fallback, other same-origin GETs are cache-first and fill the cache on
  demand, and `/api/` or cross-origin requests are never intercepted. Old `portfolio-*` caches
  are deleted on activate, and `/sw.js` revalidates (`max-age=0, must-revalidate`) in both
  `vercel.json` and `public/_headers`.
- **Guards:** `tests/content.test.js` checks the generated worker (precache list, content-hash
  version changes with content, no `/api/` interception, no `skipWaiting`) and the `/sw.js`
  cache header. 196 web tests across 12 files.
- **Verified:** built site served with the production CSP in headless Chrome registers the
  worker, precaches 58 files, and after going offline renders the hero, 9 sections, five Lab
  panels and the assistant from cache with 0 failed requests and 0 console errors; 28 API tests
  pass and the new bundle is `index-kc_FuyyG.js`.

## GitHub Actions pinned to commit SHAs (16 Dec 2026)

- **Mutable tags in CI.** `actions/checkout@v7`, `actions/setup-node@v7`, `actions/setup-python@v7`
  and `actions/upload-artifact@v4` are now pinned to their full 40-character commit SHAs with
  `# v7`/`# v4` comments for Dependabot to update. A retagged upstream action can no longer
  change what runs in CI.
- **A guard.** `tests/content.test.js` fails if any `uses:` line in `.github/workflows/*.yml` is
  not a full commit SHA with a version comment.
- **Verified:** the pinned workflow passed its own PR checks (web tests + build, API pytest);
  194 web tests across 12 files and 28 API tests pass locally.

## Documentation claims are pinned by tests (16 Dec 2026)

- **The README can no longer drift silently.** `tests/content.test.js` parses the README structure
  block and fails if any listed path is missing (expanding `src/locales/*.json`), checks that the
  29 languages named in the prose are exactly the locale files on disk, and collects the
  web-test and file-count claims from README, HANDOVER, TESTING, CONTRIBUTING and the pull request
  template, failing if any disagree with each other or with the number of test files.
- **The counts move to 193.** One new test; the current fields in those documents now say 193 web
  tests across 12 files. Historical sections in `TESTING.md` keep the numbers from their own dates.
- **Verified:** 193 web tests across 12 files, 28 API tests, build unchanged
  (`index-B8LaQ_Rh.js`); temporarily setting CONTRIBUTING's count to 148 makes the new test fail,
  so it would have caught the stale claim fixed in the previous pass.

## Documentation accuracy pass (16 Dec 2026)

- **Stale counts in the contributor docs.** `CONTRIBUTING.md` and the pull request template still
  asked for "148 web tests"; the suite has had 192 since the Lab v2 additions. Both now say 192.
- **A shell size and a measure that drifted.** `HANDOVER.md` called `src/Portfolio.jsx` a
  "66-line shell" (it is 72 lines) and now describes it without a count; it also records the
  v1.0.1 update date. `ACCESSIBILITY.md` said "74 characters max per line" while the stylesheet
  caps prose at `72ch`, so it now states the measure the CSS sets.
- **Repository description.** GitHub said "no backend"; the repository has one FastAPI function,
  so the description now says "a hardened contact API and no trackers", matching `package.json`.

## v1.0.1 (16 Dec 2026)

A patch release with no new features: the four entries below fix two counts the Lab copy had wrong
(five tools, thirty-three parameters), pin the API's Python version to the one CI tests, and record
how to recover a production deploy whose webhook was dropped. 192 web tests and 28 API tests pass at
this tag; the site is live at https://george-ekramy-portfolio.vercel.app.

## The API pins its Python version (16 Dec 2026)

- **A runtime that was only true by accident.** The contact function built on Vercel's platform
  default, which was 3.12 — the version CI tests — but every deploy printed that the default "will
  change in the future". `.python-version` now pins `3.12`, the file Vercel's own warning names.
- **A guard against drift.** `tests/content.test.js` reads both the pin and the `python-version` in
  `.github/workflows/ci.yml` and fails if they disagree, so bumping one without the other is caught
  by `npm test` rather than by a deploy.
- **Verified:** 192 web tests, 28 API tests, build clean; the production build no longer prints the
  warning and `/api/health` reports the merge commit.

## Thirty-three parameters, not two hundred (16 Dec 2026)

- **A number the page could not back up.** The neural playground lede said the 2–8–1 network has
  "about two hundred weights". It has 33 parameters: 24 weights (16 on the input layer + 8 on the
  output layer) and 9 biases (8 + 1). Every locale now names 33 in its own grammar, and
  `tests/lab-ui.test.jsx` counts the arrays `makeNet()` returns, asserts 33 and requires the
  English lede to say so, so changing the hidden width without updating the copy fails `npm test`.
- **Corrected in the docs too.** README, HANDOVER and the earlier CHANGELOG entry described the
  network with the same wrong figure; they now state 33 parameters (24 weights, 9 biases).
- **Verified:** 191 tests across 12 files, `npm run build` clean, and a probe of the built page
  confirming the panel lede in English, German, French, Japanese, Chinese and Arabic.

## The Lab lede says five tools (16 Dec 2026)

- **A stale count on the page, fixed.** `lab.lede` still read "Three tools that run entirely in
  this tab" in all 29 locales, although the section has mounted five tools since #38. An
  accessibility and print pass caught it. Every locale now names five tools in its own grammar
  (e.g. "Pět nástrojů", "П'ять інструментів", "5つのツール", "五个完全…") with the rest of the sentence untouched.
  `tests/lab-ui.test.jsx` now mounts the section, counts the panels and requires the English lede
  to start with the matching number word, so adding or removing a tool without touching the copy
  fails `npm test`.
- **Accessibility re-audit after the five-tool Lab.** axe-core (WCAG 2.0/2.1/2.2 A and AA) against
  `dist/` with the production CSP: 0 violations in eight views (English dark and light 1440, dark
  1440 with the assistant open, Arabic/light 1440, calm mode, and English light/dark plus
  Arabic/dark at 390). Where text sits on a gradient or translucent layer axe leaves contrast
  unresolved; 1,251 such nodes across seven fully revealed views were resolved analytically and
  none falls below AA, the tightest being the light-theme section-rail index at 4.66:1 for 10.24 px
  text. Recorded in `ACCESSIBILITY.md` and `TESTING.md`.
- **Print emulation verified.** Dark theme under print media: white paper, dark text, header,
  rail, filters and assistant control hidden, all five projects shown with the Web filter active (2 of
  5 on screen), the Lab panels and canvases laid out; no console errors.
- **Verified:** 190 tests across 12 files (one new), `npm run build` clean, rebuilt `dist/`.

## Two more tools in the lab (16 Dec 2026)

- **A classifier whose weights you can move.** `src/lab/classify.js` draws 600 synthetic motor
  readings from a known rule plus noise, splits them 480/120, standardises on the training half and
  fits logistic regression in 400 full-batch epochs while the page loads. The three sliders are its
  inputs; the percentage is its probability; the three bars are the exact split of the logit (`w·z`
  per reading) and sum to it, rather than a post-hoc explanation. Precision, recall and accuracy are
  measured on the 120 rows training never saw, at a threshold the visitor moves, so the recall
  trade-off is visible instead of asserted. Nothing is uploaded and no model file is fetched.
- **Cart-pole that teaches itself, in the tab.** `src/lab/rl.js` implements the standard cart-pole
  physics and tabular Q-learning over 120 states (8 angle buckets × 5 pole-speed × 3 cart-speed, 240
  numbers). A click trains 300 episodes in a few milliseconds and draws the survival curve;
  the table used for the showpiece run is the one that measured best on eight fixed validation runs,
  so pressing Train again cannot quietly make the demo worse. The run is animated normally and played
  out in one frame under calm mode. No pre-trained weights ship, and the state count, bucketing and
  reward are all in the source.
- **Copy in 29 languages.** Twelve `lab.ml.*` and ten `lab.rl.*` keys were written into every locale,
  taking each file to 221 keys, with the `{…}` placeholders (`{n}`, `{m}`, `{acc}`, `{prec}`, `{rec}`,
  `{x}`, `{a}`) preserved and the Arabic, Persian, Urdu and Hebrew files kept RTL. The classifier is
  pure text and labelled ranges, so it survives forced colours and screen readers without a canvas.
- **Verified:** 189 web tests across 12 files (16 new: 10 logic, 6 component), `npm run build` clean,
  and 30 browser checks in headless Chrome against the production CSP: both tools in English, a hot
  reading crossing the threshold, a trained run finishing at 400 steps, calm-mode replay, reset,
  Arabic RTL, 390 px, zero console errors or CSP violations. `dist/` is rebuilt from the same source.

## A share card that matches the page (16 Dec 2026)

- **The link preview is a capture now, not a drawing.** `public/og-image.png` was drawn on 29 November,
  before the editorial type refresh, so a shared link showed an older typeface, older spacing and a
  six-link nav. `scripts/make-og.mjs` now captures it from the built page: headless Chrome at
  1400 × 735 - the 1200:630 aspect at a width where the hero keeps its column - dark theme, calm mode,
  fonts awaited, floating controls hidden, `Page.captureScreenshot` at 2× and a high-quality
  downsample to exactly 1200 × 630. The script fails rather than write a crop that would cut the hero
  lede, and `tests/meta.test.js` still reads the PNG header and asserts 1200 × 630.
- **The description leads with what a recruiter needs.** `meta.description` (and `site.config.json`,
  which the tests keep identical) now opens with "Computer & AI undergraduate in Cairo, open to AI / ML
  internships", then names three things the page can show: machine learning end to end, a production
  reinforcement-learning robot, audio software in the browser. The Open Graph and Twitter descriptions
  point at the lab instead - paste a job description and read the evidence, train a small network,
  watch a detector catch a fault - because a share card is read for a second. Every claim is one the
  page already carries.
- Verified: 173 web tests across 12 files, `tests/meta.test.js` 9/9, the card regenerated from a
  `npm run build` of the merged Lab, and `dist/og-image.png` byte-identical to `public/og-image.png`.

## A lab that does the arithmetic in front of you (16 Dec 2026)

- **A new Lab section, between Projects and Skills.** Three tools run entirely in the tab, with no
  upload, no account and no model download: a job-description fit check, a neural playground and a
  drift detector. Everything is plain JavaScript in `src/lab/`, imported directly by the tests.
- **The fit check cites the page instead of flattering it.** Paste an advert and `match.js` builds
  one citable document per project, role, school, skill group and certificate, each pointing at the
  section it came from; drops advert filler ("team player", "3 years") and bare years; weights the
  rest by inverse document frequency; and answers with an IDF-weighted coverage score, the documents
  that supply the evidence, and the terms the page cannot claim. The term set is deduplicated, so
  repeating a keyword cannot move the score, and the text never leaves memory — the panel says both.
- **A two-layer network with hand-written backpropagation.** `neural.js` is a 2–8–1 tanh network
  (33 parameters, full-batch gradient descent) drawn on a canvas as a decision boundary.
  The XOR, ring and spiral presets come from a seeded generator, so a visitor, a screenshot and a
  test see the same thing; clicking adds a point and training continues on whatever is there.
- **A detector that admits what it cannot know.** `signal.js` simulates a 240-sample sensor stream
  and scores each sample against a rolling window taken only from the past. An injected fault alarms
  on the sample where it starts, never before, and a sustained step re-centres the detector after
  one window. The UI states that; `tests/lab.test.js` proves it, including that tampering with the
  future cannot change a verdict about the past.
- **Honest about the demos it does not ship.** An in-browser LLM, a Transformers.js or ONNX model,
  or a speech-to-text widget needs a 25 MB to 1 GB weight blob, which would break the CSP, the
  offline promise and the mobile budget — and could not be verified here. The decision is recorded
  in the README and HANDOVER rather than faked with a canned transcript.
- **Calm mode and screen readers were designed in, not retrofitted.** With `data-fx="0"` the
  playground runs 120 steps per click instead of animating, and injecting a fault jumps the chart to
  the window after it instead of streaming towards it. Each canvas is `aria-hidden` with a visually
  hidden `role="status"` summary, and every control is a real button, so nothing depends on the
  picture.
- **29 locales, three tools.** 44 new keys — `nav.lab`, `lab.*`, `lab.fit.*`, `lab.nn.*`,
  `lab.anom.*` — written into all 29 files, taking each to 199. Placeholders (`{a}`, `{b}`, `{acc}`,
  `{n}`, `{w}`, `{z}`) are preserved and the French strings got their non-breaking spaces before
  punctuation, both enforced by `tests/locales.test.js`.
- Verified: 173 web tests across 12 files (25 new: 15 logic, 10 component) and 28 API tests; build
  clean; browser QA on the built site with the production CSP — lab 24/24 (including 320 px, RTL
  Arabic and German), smoke 17/17, design 17/17, assistant 40/40, forced colours 6/6, axe clean with
  the Lab rendered and on screen, and no third-party request during the run.

## Assistant: the long CV, and the proof that every passage is reachable (15 Dec 2026)

- **The assistant now knows the long edition of the CV.** The panel only quoted the two-page PDF,
  so a recruiter asking about the beam, the hydrogen experiment, the choir show or the soft skills
  got the page summary or an honest "I couldn't match that". `src/assistant/cv.js` grows from 18
  passages to 48: the 30 new ones are the claims only the long CVs carry — the 500 kg beam built
  from 3 × 3 cm wooden pieces and epoxy, generating hydrogen from plastic, a catalyst and a
  microwave, the concrete filtration stages (filter paper, cation resin, lemon for pH, sand and
  activated charcoal), the irrigation thresholds (70 % soil moisture, an LDR switching UV lamps),
  the Raspberry Pi-versus-ESP32 budget trade-off, the sold-out Giant Coralangian show, the
  relativity edit with its split-screen conversation, Lion & Lamb's three-camera edit, the IEEE
  C++ sessions on Thursdays and Fridays, the STEM school's Egypt-wide intake, the Concentrix
  empathy work, the olympiads, the summer program, Brooks Brainery's courses, nine soft skills and
  four interests. Each is one claim, quoted verbatim in the CV's English.
- **Nothing on the page changed.** The new passages are marked `doc: 'long'`, are never rendered
  and never appear in a section overview; a test asserts that. They answer with a `CV · detail`
  badge instead of a page number, because they come from a document the page does not link to and
  a page number would point at a page that does not say it.
- **Topics the page never printed are now answerable.** `CV_TOPICS` in `entities.js` declares
  interests, soft skills, the beam, Make Energy, Giant Coralangian, Lion & Lamb, the relativity
  edit, Brooks Brainery, the climate and math olympiads and the digital summer program as
  `kind: 'cv'` records. They live there rather than in `data.js` precisely so they stay off the
  page. The two generic ones are labelled with locale keys (`chat.interests`,
  `chat.softSkills`), and the translated label doubles as an alias, so the question works in
  Arabic and German too.
- **Composite answers where the CV lists things.** "What are your interests?" quotes all four
  paragraphs; "do you go to the gym?" quotes only the one about the gym. The interests come back
  in the CV's own order when the question names nothing specific.
- **Retrieval got a second gate instead of more keywords.** A passage must now contain half of the
  question's content words *and* those words must carry half of the question's information,
  measured by IDF. That is what stops "which school did you go to" from quoting the TEDx passage
  that happens to contain "school", while "how much did the beam hold" still lands on the beam.
  No intent keyword was added for any of the new reach; the `INTENTS` tables are untouched.
- **Words match their families.** A very small English stemmer ("read" → "reading", "build" →
  "building", "running" → "run") and an Arabic word-family fold (article off the front, possessive
  or plural off the back) run on both sides of every search, so "اهتماماتك" finds "الاهتمامات"
  and "what do you read" finds the reading passage.
- **The proof, not a sample.** `tests/coverage.test.js` enumerates the whole possibility space:
  every passage is the top hit for its own words with full coverage and never dead-ends; every
  passage carries a section, a topic or an entity; every entity and passage reference resolves;
  every alias of every named thing resolves to its own record; all 29 locales answer sections,
  topics, the CV and refusals in their own words; and the corpus contains no scholarship, date of
  birth, IELTS, French, home-address, national-ID or registration-number string. 148 web tests in
  total (15 new).
- **Two fixed along the way.** A certificate's entity id now matches the chunk group the CV tags
  use (`huawei`, `ml-specialization`), so a quoted certificate names its certificate instead of
  falling back to the section title; and `scripts/set-url.mjs` no longer rewrites a file that is
  already correct, which made the metadata idempotency test fail on a Windows checkout whose line
  endings differ.

## Assistant that reads the CV, editorial type, real metadata and a secured endpoint (15 Dec 2026)

- **The assistant now quotes the CV itself.** The panel answered from the rendered page, so the detail a recruiter downloads never surfaced: the XSS and zero-validation file-upload findings at Qestit, the 600 s → 500 s handling-time cut at Concentrix against a 750 s target, the eight-band equalizer and biquad chain, the Perlin terrain and Fibonacci particles, the Codeforces practice. `src/assistant/cv.js` holds nineteen hand-chunked passages from `public/George_Ekramy_CV.pdf`, one claim each, and answers quote them verbatim with a `CV · page N` badge. The quoted passage stays English (its source language) and is marked `lang="en"`; the frame and the badge are translated in all 29 locales through two new keys (`chat.depth`, `chat.cv.source`), taking each file to 152.
- **Named things resolve to themselves.** `src/assistant/entities.js` builds a card for ACUD, Qestit, Concentrix, the visualiser, the platformer, Live In Mars, Huawei, the University of London and every other project, certificate and role from `data.js`. "What did you do at Live In Mars?" no longer reads as a location question, and "did you work with Bluetooth?" lands on the hearing device instead of the whole experience section.
- **Retrieval is BM25, not cosine.** A short CV bullet and a whole section are not comparable units; BM25 normalises by length and saturates term frequency, so the passage that answers the question beats the one that merely mentions it. The TF-IDF ranker stays for the project recommender, where every card has the same shape. A stopword's franco variant is no longer an index term: "the" transliterates to a two-letter Arabic word that had made every English document match every Arabic query.
- **One scoped follow-up instead of a wall of chips.** An answer that stops at the page summary offers a single "More detail from the CV" chip carrying the scope of the answer it belongs to; an answer that already quoted the CV offers none.
- **Editorial type.** Bricolage Grotesque (variable) on headings and counters, Instrument Serif italic as a hero accent, both self-hosted so the CSP keeps `font-src 'self'`. The serif is gated off Arabic, Persian, Urdu and Hebrew, where the face has no glyphs and a fallback serif would break the line. Cards move to 22 px radius and section titles tighten.
- **A ticker built from the page's data.** Skill groups and project titles scroll under the hero, duplicated for a seamless loop, `aria-hidden` because the same information is in the sections. It pauses on hover, runs the other way in RTL, stops at its start in calm mode and reduced motion, and is hidden in print.
- **A real contact endpoint.** `api/index.py` (FastAPI) accepts JSON only, caps the body at 8 KB, checks the Origin, throttles per IP, returns field-name-only 422s, and forwards through Resend only when `RESEND_API_KEY`/`CONTACT_TO` exist — otherwise 503 with the mailto fallback named. 28 pytest cases, a CI `api` job and `npm audit --omit=dev` run on every push. The static build is untouched; the function is a rewrite target in `vercel.json`.
- **Three spoken languages.** Arabic (native), English (full professional) and German (A1). French is gone from `SPOKEN`, the JSON-LD and the PDF; the printed PDF was edited by removing only the trailing French entry, so the remaining three keep their original glyphs. Both docx sources were updated too.
- **Metadata that works without a domain decision.** `site.config.json` is the single source for the public origin; `scripts/set-url.mjs` rewrites `index.html`, `sitemap.xml` and `robots.txt` from it, atomically, and refuses anything that is not an https origin. Canonical, `og:url`, `og:image` (1200 × 630) and `twitter:card=summary_large_image` now ship, with `public/sitemap.xml` and a `Sitemap:` line in robots.
- Verified: 133 web tests (27 more than the previous build) and 28 API tests; browser QA on the built site — assistant 29/29, design 17/17, smoke 17/17, forced colours 6/6, axe clean with the panel open; production checks against Vercel for health, CORS, content type, invalid JSON, delivery fallback and security headers.

## Translation sweep, CV parity and number/date formatting (30 Nov 2026)
- **No hardcoded sentences left.** The mailto subject was still built inline in English (`Portfolio enquiry from ${name}`); it now comes from `form.subject` with the visitor's name interpolated. The only remaining template-built strings are the certificate and copy-button `aria-label`s, and those already interpolate `t()` text plus a name, issuer, date or address. Every sentence in the UI is a locale key.
- **Project context lines are translated.** `Red Sea STEM · Capstone, team of 3` was English prose inside `data.js`. The shared institution stays as data and the phrase moves to two new keys, `proj.ctxCapstone` ("Capstone, team of {n}") and `proj.ctxCourse` ("{course} course"), with the team size passed through `toLocaleString(lang)` so Bengali, Persian and Urdu show their own digits. Project titles, universities, course titles, tools and certificate names remain untranslated proper nouns (documented in README).
- **German A1 added.** The downloadable PDF lists German (A1) as well as French (A1); the page now shows both, and JSON-LD `knowsLanguage` matches (`Arabic`, `English`, `German`, `French`). Four languages in Credentials, four in the structured data, both tested. This reverses the 28 Nov decision to list Arabic and English only; the print grows from 9 to 10 A4 pages because the extra row moves Contact onto its own page.
- **Gregorian months everywhere.** `Intl.DateTimeFormat('fa')` follows the Solar Hijri calendar, so Persian dates rendered as تیر ۱۴۰۵ while the CV says 2026. Months are now formatted with `fa-u-ca-gregory`; all 29 locales show Gregorian month names matching the CV.
- **Counter polish.** The count-up could format a `-0` (`-০` in Bengali) when `requestAnimationFrame` fired a fraction before `performance.now()`; the eased progress is now clamped at zero. Counter digits use `toLocaleString(lang)`, so Bengali shows ৫ / ৭ / ৩ and Persian ۳ / ۵ / ۲.
- **Danish CTA.** `hero.ctaCv` read "Download CV" in `da.json`; now "Hent CV".
- **Four QA passes over all 29 locales.** Coverage audit: 0 `t()` keys missing from `en`, 0 parity/placeholder/empty/U+FFFD problems. Two review passes fixed forty-odd wording problems — Japanese "募集中" → "インターンシップ希望", Russian "Главный проект" → "Избранное", "live project" calques in ru/uk/cs/fa/he/el/ar, German "Tourguide-Roboter" → "Reiseführer-Roboter" and "Browser-Platformer" → "Browser-Jump-’n’-Run", French "en Page Object Model" → "avec le Page Object Model", Korean and Telugu politeness, Hebrew/Ukrainian/Romanian/Czech terminology. The runtime pass then loaded all 29 locales at 390 and 1440 px against the built site with the production CSP: 0 problems (no English fallback outside proper nouns, no overflow, no key leaks, correct `lang`/`dir`, 29 language buttons, no console errors).
- **Fifth pass, data-driven.** Every locale value was compared with English and every value in a non-Latin script scanned for Latin sentences. The only matches left are proper nouns (names, *University of London*, *TEDx Youth*, *Arduino Uno*). Eight email subjects read awkwardly (`da` used "fra … fra", `fa` "از … از", `ro` "din … de la", `id` "dari … oleh", `he` said "personal file" instead of portfolio, `ta` read "on behalf of"), Swedish called every capstone an "examensprojekt" and German wanted "Arduino-Kurs"; all now read naturally. The Dutch form placeholder was also rewritten to "Waar werk je aan, en waar kan ik bijdragen?"
- **Language of parts (WCAG 3.1.2).** English blocks that stay English on a translated page now carry `lang="en"`: project titles, employers, schools, certificate names and issuers, and activity organisers. A screen reader switches voice instead of reading “Smart Irrigation System” with a Japanese or Arabic voice. Course titles, tools and technology names are proper names/technical terms, which the criterion excepts. ACCESSIBILITY.md moves 3.1.2 from *Partly met* to *Met*.
- **French typography.** French text now uses a non-breaking space before `:`, `?`, `!` and `;`, and inside « guillemets », as French typesetting requires. Without it a line could break just before the colon or question mark. Verified in the rendered page (`&nbsp;` in the form placeholder and the three CV bullet colons).
- **Project filter.** Projects can be narrowed to Web, Hardware or Science with a labelled button group (`aria-pressed`); All restores the list. Filtered-out cards carry the `hidden` attribute, so they leave the tab order and the accessibility tree rather than merely going transparent. The scroll-reveal observer is re-armed on every change and matching cards are marked visible immediately, so a click never leaves blank cards. A visually hidden `role="status"` region announces the new count ("Showing 2 of 5", localised, with locale digits); it stays empty until the first click so nothing is read out on page load. The choice is not persisted (a reload shows all five) and print ignores it: the printed CV always lists every project. Five new keys (`proj.filterAll`, `proj.filterWeb`, `proj.filterHardware`, `proj.filterScience`, `proj.showing`) bring all 29 locales to 135.
- **Social metadata.** Added `og:site_name` so card previews still name the site while the card is text-only (`summary`) and the absolute image URL waits on the domain.
- **Four new tests.** The locale suite now fails on a plain space before `? ! ; :` in any language and on missing French non-breaking spaces; the content suite fails if `og:image` appears before an absolute URL exists or if the text-only card switches to `summary_large_image` early, and it fails if `public/_headers` and `vercel.json` drift apart on any Cache-Control rule.
- **Dead code removed.** `MARQUEE` was exported from `data.js` but never rendered; deleted. The matching CSS went too - the `.marquee` block, both keyframes, the RTL override and the four print/forced-colours references - so the stylesheet no longer styles markup that does not exist.
- Tests 83/83, `npm run build` clean, `public/`↔`dist/` identical, CSP hash unchanged.

## Header motion, vCard, PWA and narrow-screen fixes (29 Nov 2026)
- **Theme button morph.** The three glyphs (sun → half-disc → moon) now share one 18 px box; advancing the theme rolls the current glyph out while the next one rolls in (0.5 s spring, 0.28 s fade). `aria-label` still names the next theme, so nothing changes for screen readers. The 12° hover spin was removed from both header buttons at the user's request — the theme button now only picks up the surface tint, and the leftover `transform` transition on `.icon-btn` was dropped as dead weight.
- **Hamburger to X.** The icon is replaced by three real bars: opening fades the middle bar out (scaled to 0.2) while the outer bars slide to the centre and rotate ±45°, with the same spring. The transition is reversible and disappears entirely in calm mode; the button keeps its `aria-expanded`/`aria-label` state.
- **320 px overflow, the real one.** Chrome's mobile emulation zooms the layout out when a page overflows, which had hidden this: `.timeline` used a single `1fr` grid track, and that track is `auto`-sized with a minimum of its content, so long Swedish, Danish and Tamil strings pushed the page 15–33 px wide at 320 px (`innerWidth` 345/353 against `clientWidth` 320). The track is now `minmax(0, 1fr)`, timeline items carry `min-width: 0`, and card titles/organisations break long words. Verified with 87 loads (29 locales × 320 desktop / 320 phone / 390 phone): 0 problems, no zoom-out.
- **"Present" is translated.** Date ranges used a hard-coded English "Present"; a new `ui.present` key carries it in all 29 locales, and `range()` now takes `t`. Dates are also wrapped in `<time dateTime>` for experience, education and extras.
- **vCard.** Contact gained a **Save contact** button beside the CV download; it serves `/george-ekramy.vcf` (VCARD 3.0, CRLF line endings) with the same name, title, email, phone, location, LinkedIn and site as the page. Contact actions sit in a `.contact-actions` row that wraps on a phone.
- **Back to top.** Past 1,200 px a 48 px floating button appears at the inline-end edge; it mirrors under RTL, is hidden in print, is `aria-hidden`/`tabindex="-1"` while off, and steps aside once the footer bar (which has its own back-to-top link) is in view.
- **Print contact line.** The printed page now opens with a `.print-contact` line — email, phone, LinkedIn, GitHub and location — since the header and contact form are not printed. Credential profile URLs are suppressed in print so LinkedIn prints once (GitHub is not on the certificate cards). The print layout measures 8,387 px and still paginates to 9 A4 pages.
- **PWA metadata.** `public/site.webmanifest` (name, short name, standalone display, theme/background, `lang`/`dir`, 192 and 512 PNG icons rendered from `favicon.svg`) plus `application-name` and `apple-mobile-web-app-title`. Cache headers cover the icons, manifest and vCard in both `vercel.json` and `public/_headers`.
- **Share card honesty.** `twitter:card` declared `summary_large_image` with no `twitter:image`, which makes X render an empty large card. It is now `summary` (a text card that needs no image), and a comment in `index.html` records the two lines to add — absolute `og:image`/`twitter:image` plus the switch back to `summary_large_image` — once the production domain is known.
- **Structured data.** JSON-LD now lists `worksFor` (ACUD) and seven `hasCredential` entries matching the certificate cards.
- **Bidi form fields.** The name and message fields now carry `dir="auto"`, and email stays `dir="ltr"`. On an Arabic page an English name and an English message read left-to-right while Arabic input reads right-to-left; on the English page pasted Arabic flips the same fields. Verified on the final build in ar and en at 390 px.
- **Menu current section.** The mobile sheet marks the section in view with `aria-current="location"` and a tinted row; the desktop nav switched from `aria-current="true"` to `"location"` for the same reason.
- **Windows High Contrast.** Forced-colour modes replace author backgrounds with the system Canvas colour, which erased the three menu bars and the "current section" tint. A small `@media (forced-colors: active)` block now paints the bars with `CanvasText`, outlines the current nav link and the current sheet row with a 2 px `CanvasText` border, colours the active rail marker `Highlight`, and forces the floating button's border to `CanvasText`. Verified with Chrome's forced-colours emulation at 1440 and 390: bars white on both, current link 2 px solid, sheet row 2 px solid, glyph stroke white.
- **GitHub profile.** `https://github.com/GeorgeEkramy` is now the fifth contact row (GitHub icon, `rel="me noopener noreferrer"`, LTR value, translated label left as the brand name), appears in the printed contact line, sits in JSON-LD `sameAs` next to LinkedIn, and is a second `URL:` in the vCard. At 320 px the row measures 53–259 px inside the 320 px viewport with no clipping.
- **CV wording check.** The hard numbers the CV carries were already on the page (#1 KPI ranking, 600 s → 500 s against a 750 s target, ten visualisations, eight-band EQ, capstone team sizes), so nothing was invented; the two STEM cards now read "Capstone, team of 3" and "Capstone, team of 4" instead of "3 people"/"4 people".
- **No-JavaScript fallback completed.** With scripting off the page now offers four underlined links — CV, email, LinkedIn and GitHub — each exactly once: the pre-mount block carries the CV download and the email address, and the `<noscript>` block adds LinkedIn and GitHub beside the university line, phone and location. Before this, a visitor without JavaScript (or with a bundle that failed to load) could not reach either profile. A test asserts each href appears exactly once. Verified at 390 and 1440 px: one h1, 16.6:1 text contrast, no block overlap, no horizontal overflow.
- **Dead keys removed.** Seven unreferenced strings (`hero.scroll`, `stat.intern`, `stat.spec`, `stat.huawei`, `contact.cta`, `footer.language`, `form.copyAddr`) and `cred.verify` left each locale at 121 keys; the parity, non-empty and placeholder tests still pass.
- `formatMonth` and `languageName` are memoised instead of building a new `Intl` formatter on every call.
- Verified on the final build: 79/79 tests, clean build (55.44 kB CSS, 282.02 kB JS), Lighthouse 100/100/100/100 on desktop and mobile, 87 narrow loads with 0 problems, 27 axe runs with 0 violations, print harness 0 problems, header/morph harness 0 problems, back-to-top harness 0 problems, forced-colours harness 0 problems, CSP hash identical in `index.html`, `dist/index.html`, `vercel.json` and `public/_headers`.

## Scannability, rail and print polish (29 Nov 2026)
- Added a decorative section rail (`01`–`06`) at the inline-end edge from 1280 px up; the marker for the section in view lights up. It is `aria-hidden`, ignores pointer events, mirrors under RTL, is hidden in print, and its inactive markers sit at 78% opacity so they pass 4.5:1 in every theme (an earlier 40% opacity failed axe's colour-contrast rule).
- Bullet lists are now numbered (`01`, `02`, …) in the mono face instead of using a small gradient dash, so a reader can follow a line of evidence without re-reading.
- The credential cards use a decorative `Award` icon instead of issuer initials, and the program/issuer/date spans are separated by real whitespace. axe's `label-content-name-mismatch` (WCAG 2.5.3) flagged the old links: the visible text concatenated to `HCIA-AI V4.0HuaweiSep 2026` while the `aria-label` read `Verify: HCIA-AI V4.0, Huawei, Sep 2026`. Both the icon and the spacing fix the mismatch without changing what screen readers announce.
- The axe harness now scrolls the whole page first and only then runs: the old runs were partly vacuous because unrevealed panels have opacity 0 and axe skips them. With every panel visible: 27 runs, 0 violations; a further 39-run sweep (all 29 languages at 1440, 10 at 390) also reports 0.
- Print: section padding trimmed to 8 mm / 5 mm. The in-page print layout is 8,415 px tall (about 7.5 A4 pages); Chrome's print preview paginates that to 9 A4 pages because of `break-inside: avoid` on cards. White background, no clipped panels, no micro-text, nav/rail/language switcher/form hidden.
- Verified: 75/75 tests; 29 locales x 5 widths = 145 layout loads with 0 overflow/clipping/text overflow and correct lang/dir; 29 locales x 7 desktop widths = 203 nav-fit checks with no crowding (worst 12 px, English at 1040); behaviour suite (structure, theme cycle, language switch, menu focus trap, motion pause/resume/calm parity, form validation, print, reduced motion, no-JS, CSP) all green.

## Eight more languages + fuller, calmer motion (29 Nov 2026)
- Added eight locales: **nl** (Nederlands), **sv** (Svenska), **da** (Dansk), **cs** (Čeština), **ro** (Română), **uk** (Українська), **he** (עברית) and **fa** (فارسی). Every file carries all 127 keys; Hebrew and Persian are the third and fourth RTL locales, so `<html dir>` flips for them too.
- `tests/locales.test.js` now covers 29 files, asserts unique codes and names, and rejects U+FFFD replacement characters (a cheap guard against encoding damage in hand-edited translations).
- The 320 px matrix caught one new overflow: a long Danish compound in a card summary exceeded its box. Card summaries and bullet lists now use `overflow-wrap: break-word`, so long compound words in any language wrap instead of clipping.
- **The full experience is the default again.** Ambient decoration had been disabled globally in the previous pass; it now runs by default and stops only for `prefers-reduced-motion`, the footer **Reduce motion** control, or when the decoration is off-screen (paused via `IntersectionObserver`) or the tab is in the background (`data-hidden`).
- Calm mode is not a stripped page: verified identical content (20 panels, 6,588 characters, every reveal at full opacity, hero words settled) with all ambient animations at `none`.
- Timing polish: reveals are quicker and settle without scaling text (0.8 s/1.1 s → 0.45 s/0.6 s, 18 px travel), the headline words land in 0.6 s instead of 0.75 s, and counters count in 0.8 s instead of 1.1 s.
- Each entry's summary line now carries a hairline accent so the scan path is title → summary → bullets on a dense page.
- Verified: 75/75 tests; 29 locales × 5 widths (320, 390, 768, 1024, 1440) = 145 loads with zero overflow, zero clipping, zero text overflow, correct `lang`/`dir` (ar, ur, he, fa rtl), 29 language buttons and no console errors; header fit 0 problems across 29 languages at 1040–1440 px (worst gap 12 px, English at 1040); 28/28 interaction checks; axe-core 27 runs, 0 violations; Lighthouse 100/100/100/100 on desktop (LCP 0.3 s) and mobile (LCP 1.1 s, CLS 0); print still 8 A4 pages; no-JS fallback intact; a new motion harness confirms pause/resume and calm-mode content parity.

## CV content pass (29 Nov 2026)
- Added a full **Education** section between Experience and Projects: BSc in Computer & Artificial Intelligence at the University of London (EUE), Cairo (Oct 2024 – Sep 2028) with relevant coursework, and the STEM High School Diploma from The Red Sea STEM School, Hurghada (Oct 2021 – Aug 2024). Section numbering, navigation and the active-section observer now include Education.
- Expanded the skills matrix with data preprocessing, feature selection, WebdriverIO, IntelliJ IDEA, Android Studio and Page Object Model; the Qestit card now surfaces Appium, WebdriverIO, JMeter, Allure and Page Object Model alongside Playwright, Selenium and Burp Suite.
- Ten new localised keys (`nav.education`, `edu.*`, `place.hurghada`, `sk.preprocess`, `sk.selection`) added to all 21 locales; course titles and institution names stay in English as proper names. 127 keys per locale.
- Raised the desktop navigation breakpoint from 900 px to 1040 px so six section links fit without crowding in every language; the mobile menu remains in use below that width.
- The hero summary is no longer hidden behind the reveal observer, so it is visible on first paint (LCP = FCP) and is not dependent on JavaScript animation. Mobile Lighthouse LCP improved from 3.6 s to 1.1 s.
- JSON-LD now lists both schools under `alumniOf` and Arabic/English under `knowsLanguage`.
- Added `tests/content.test.js` (education keys, every data-driven sentence resolves, section order, project/certificate counts).
- Re-ran axe-core on the final build (27 combinations: 3 widths x 3 themes x en/ar/ta) and fixed the one finding: the header brand link carried an `aria-label` that did not include the visible "GE" mark, tripping `label-content-name-mismatch`; the redundant label is gone and the re-run is clean.
- Removed the unused Tailwind v4 toolchain (`tailwindcss`, `@tailwindcss/vite`) from `vite.config.js` and devDependencies; the production CSS/JS hashes are identical without it, confirming it was dead weight. `lightningcss` is now a direct devDependency because `build.cssMinify: 'lightningcss'` depends on it and it had only been present transitively.
- Verified: 66/66 tests, 105 locale/width loads with zero overflow, 28 interaction checks, Lighthouse 100/100/100/100 on desktop (LCP 0.3 s) and mobile (LCP 1.1 s), print still 8 A4 pages.

## Greek language (29 Nov 2026)
- Added `el` (Ελληνικά): full translation, LTR, auto-detected from `el*` browser tags, and listed in the footer switcher.
- Locale suite now covers 21 files.

## Deployment pass (29 Nov 2026)
- Added the missing `public/favicon.svg` and `public/robots.txt` (the built site referenced the favicon but did not ship it), and a `public/_headers` file for Netlify / Cloudflare Pages.
- Added `favicon.ico` (32 px), an opaque `apple-touch-icon.png` (180 px) and a branded 1200 x 630 `og-image.png`. The icon set uses the current dark token (`#161618` / `#F5F5F7`), and `og-image.png` is ready to be referenced once the domain exists.
- Added an ink-friendly `@media print` stylesheet: white background and dark text in every theme, no header/nav/buttons/effects, no animation or reveal offsets, bordered cards, and external URLs printed after link text. Chrome renders the page as an 8-page A4 document with no clipped elements.
- Added a schema.org `Person` JSON-LD block (role, university, location, `knowsAbout`, LinkedIn) so search engines can build an entity card; verified it parses and does not trip the CSP.
- Added a GitHub Actions workflow (`.github/workflows/ci.yml`) that installs, tests and builds on pushes to `main` and on pull requests, and uploads `dist`.
- Pre-paint `theme-color` now matches the React tokens (`#F5F5F7` light, `#161618` dark, `#000000` OLED). The inline-script hash was regenerated in `vercel.json` and `public/_headers`.
- `vercel.json` and `public/_headers` cache the icon files and `og-image.png` as well as assets and the CV.
- Mobile menu: focus moves into the panel on open, Tab is trapped between the menu button and the links, Escape returns focus to the button, and resizing to desktop closes it. The panel is exposed as a labelled modal dialog.
- Language/direction changes apply in a layout effect, so RTL locales no longer flash LTR.
- Removed a dead reduced-motion hook/prop and made the footer year dynamic.
- The `<noscript>` fallback no longer duplicates the pre-mount h1/intro and uses the current dark palette.
- Fixed three translated-layout bugs surfaced by a new 21-locale x 5-width browser matrix: the hero clipped on 320 px phones in Turkish and Tamil (font scales down under 360 px), `contact-title` could not break or hyphenate one long word (ru/it/ta/te/pl overflowed the card), and `.contact-label` was being flex-shrunk below its text in Tamil.
- Verified: 105 locale/width loads with zero overflow or clipping, the interaction harness (28 checks on the final build; 73 on the pre-final build) covering the menu focus trap, theme persistence, Greek/Arabic switching, form validation and link safety, reduced-motion boot, contrast 10.75:1 to 16.83:1 across the three themes, and no console or CSP violations.
- Lighthouse 13.6 on the final build: 100 performance, accessibility, best practices and SEO on both desktop and mobile (mobile LCP 1.1 s, CLS 0, TBT 10 ms).
- Rebuilt and re-ran the suite: `npm run build` clean, 62/62 tests passing. Docs corrected to match the code.

## AI/ML redesign + 21 languages (28 Nov 2026)

### Languages
- 21 locales, one JSON file each in `src/locales/`: en, zh, hi, es, fr, ar, bn, pt, ru, ur, id, de, el, ja, tr, vi, ko, it, ta, te, pl.
- Every sentence goes through `t('key')` (`src/i18n.jsx`). English is bundled as the fallback; the other 20 load on demand as small chunks.
- Auto-detects from `navigator.languages` (first supported match, base language only, e.g. `pt-BR` gives `pt`). A manual pick is saved in `localStorage` (`ge-lang`) and wins over detection.
- Language switcher sits at the bottom of the page (footer). Arabic and Urdu set `dir="rtl"` on `<html>`; the layout uses logical CSS properties so everything mirrors. `<html lang>`, the page title and meta description also switch.
- Month/year dates and the "languages spoken" names use `Intl`, so they localise automatically.
- Project names, company names, tool names and certificate names are intentionally not translated.
- To add a language: copy `en.json`, translate, add an entry to `LANGUAGES` in `src/i18n.jsx`.
- Translations were written by an AI, not a native-speaker review. Worth a skim by speakers for the languages you care about.

### Redesign
- Positioned for AI/ML: new hero ("I turn data into intelligent systems"), AI internship first, ML skills group first and highlighted, AI credentials highlighted. Qestit stays in Experience as a normal entry (shorter copy, no testing branding anywhere else).
- Replaced the fluid/shield/audio canvas scenes, HUD, ticker and section rail with: a pointer-reactive aurora in the hero, word-by-word headline reveal, scroll-linked progress bar, staggered reveals, card spotlight and tilt (mouse only), and animated project art.
- Themes: light, dark and OLED, with a stored `oled` value honoured.
- Works with reduced motion (static frame, no animation) and without JavaScript animation.

### Kept from the previous build
- The contact form stays a **mailto draft builder** (local validation, honeypot, client-side 3-per-15-minute rate limit); it never sends or stores anything.
- The manual "Reduce motion" control and cross-tab theme/language sync.
- Certificate Verify links go to the LinkedIn profile.

### Removed (not carried over)
- Keyboard shortcuts dialog and interface sounds.
- The separate Audio section (the visualiser is now the featured project, still linking to the live demo).
- Per-skill notes and tier badges, and the Concentrix metric tiles.

### Build / deploy
- `vite.config.js`: `assetsInlineLimit: 0`. Without it Vite inlined small fonts as `data:` URIs, which the CSP (`font-src 'self'`) blocks.
- `index.html`: meta/OG text updated for AI/ML. The theme script hash lives in `vercel.json` and `public/_headers`.
- Tailwind is still installed and configured but no longer used by the CSS; it is a candidate for removal in a later cleanup. (Removed on 29 Nov 2026 — see the CV content pass entry.)
- Tested in headless Chrome at 1440 and 390 px (touch, 2x), English, Arabic, Urdu, Japanese: no horizontal overflow, no console errors, no CSP violations when served with the `vercel.json` CSP. Not tested on real Safari/iOS or Firefox.

## Round 3
- Languages spoken: Arabic (native) and English (professional) only. German and French removed (counter now reads 2). To add German as learning, add one entry to SPOKEN in src/data.js.
- Glass: pointer, finger-drag or tilt moves one shared light. Panels get a specular highlight, a lit edge and a dark rim; at the top quality tier, blur/saturation and panel depth shift with scroll speed. Highlight alpha is capped so contrast holds. Solid and reduced-transparency modes disable it; reduced motion keeps it static.

