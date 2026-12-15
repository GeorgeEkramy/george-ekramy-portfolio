# George Ekramy: AI/ML portfolio

Vite 6 + React 19, plain CSS, `lucide-react` icons, self-hosted fonts. No backend, no trackers, no cookies.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm run preview  # serve dist/ locally
npm test         # Vitest + jsdom (83 tests)
```

## Structure
```text
.github/workflows/ci.yml  npm ci + tests + build on GitHub
index.html            meta/OG tags, Person JSON-LD, pre-paint theme script (CSP-hashed), noscript fallback
vercel.json           security headers + CSP + asset caching (Vercel)
public/_headers       same headers/caching for Netlify / Cloudflare Pages
public/               CV pdf, vCard, web manifest, favicon.svg/ico, icon-192/512.png, apple-touch-icon.png, og-image.png, robots.txt
src/main.jsx          fonts + providers
src/Portfolio.jsx     sections, components, contact form, theme hook
src/data.js           language-independent content (education, dates, orgs, tools, links)
src/i18n.jsx          t(), language detection, switcher state, RTL
src/locales/*.json    one file per language (29)
src/motion.js         pointer/scroll/tilt motion, quality tiers, cross-tab sync
src/index.css         tokens, themes, layout, motion
tests/                Vitest suites (theme, i18n, locales, motion, contact, content)
```

## Editing content
Sentences live in `src/locales/en.json` (and the other 28 files). Dates, company/tool names, education entries and links live in `src/data.js`. Project, company, tool and certificate names are intentionally not translated; university and school names and course titles stay in English for the same reason. Project context lines are split so the prose is translated: `Red Sea STEM` stays as data, while "Capstone, team of {n}" and "{course} course" come from `proj.ctxCapstone` / `proj.ctxCourse`, with the team size localised (`toLocaleString(lang)`).

29 UI languages: en, zh, hi, es, fr, ar, bn, pt, ru, ur, id, de, el, ja, tr, vi, ko, it, ta, te, pl, nl, sv, da, cs, ro, uk, he, fa. Arabic, Urdu, Hebrew and Persian are RTL; the layout uses logical properties, so everything mirrors. To add a language, copy `en.json`, translate every one of the 135 keys, and add an entry to `LANGUAGES` in `src/i18n.jsx`; `tests/locales.test.js` enforces parity, non-empty values, placeholders and the RTL list.

The page mirrors the downloadable CV: a summary in the hero, then Experience, Education (BSc plus STEM diploma and relevant coursework), Projects, Skills, Credentials (certifications, leadership, languages) and Contact. Projects can be narrowed to Web, Hardware or Science with a labelled button group; the choice is not stored and print still lists every project. Keep `src/data.js` and `en.json` in sync with `public/George_Ekramy_CV.pdf` when the CV changes. Credentials lists the same four languages as the PDF — Arabic (native), English (professional), German (A1) and French (A1) — and so does the JSON-LD `knowsLanguage`.

## Motion and reading comfort
The full experience is the default: the hero aurora drifts, the headline settles in word by word, panels reveal, counters count up and the project artwork moves. The header follows the same language: the theme button rolls from sun to half-disc to moon as the theme advances (three glyphs share one box), and the menu bars fold into an X — the middle bar fades while the outer two rotate into place. All of it is decorative (`aria-hidden`) and nothing depends on it to be read.

Motion stops in three situations: the **Reduce motion** control in the footer (stored per browser), the OS `prefers-reduced-motion` setting, and whenever the decoration scrolls out of view or the tab is in the background (an `IntersectionObserver` pauses it, which also saves battery). Calm mode removes movement only. Every section, card, number, chip, link and the static project artwork stays, so the page never degrades into a stripped text version.

Reading supports stay on in both modes: 72-character measure, 1.6 line height, one scannable summary line per entry with a hairline accent, numbered bullets, labelled chips and a section index in the kicker (`01` to `06`). On screens 1280 px and wider a fixed `01`–`06` rail sits at the inline-end edge and highlights the section in view; it is decorative (`aria-hidden`, no pointer events) and hidden in print and on narrower screens.

Past 1,200 px of scrolling a 48 px **Back to top** link appears in the inline-end corner (mirrored under RTL, hidden in print), and it steps aside once the footer bar is in view, where the footer's own **Back to top** link takes over. While hidden it is `aria-hidden` and removed from the tab order, so it never becomes a ghost stop. On paper, the hero carries the email, phone, LinkedIn and location so a recruiter does not have to reach the last page for an address; each credential's profile URL is printed once, in Contact, instead of after all seven cards.

## CSP and headers
`index.html` contains one inline script (the pre-paint theme switch). Any edit to it changes the hash:

```bash
node -e "const s=require('fs').readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(s).digest('base64'))"
```

Put the result in **both** `vercel.json` and `public/_headers`. After a build, the same command against `dist/index.html` must print the same value.

## Deploy
### Vercel
Import the repo, framework preset **Vite**, build `npm run build`, output `dist`. `vercel.json` supplies the CSP, security headers and asset caching.

### Netlify / Cloudflare Pages
Build `npm run build`, publish `dist`. `public/_headers` is copied to the output and supplies the same headers.

### GitHub Pages
Publish `dist`; header files are ignored. If serving from a subpath, set `base` in `vite.config.js` and update the absolute `/favicon.svg` and `/George_Ekramy_CV.pdf` references.

### CI
`.github/workflows/ci.yml` runs `npm ci`, `npm test` and `npm run build` on pushes to `main` and on pull requests, then uploads `dist` as a 7-day artifact. It takes effect once the project is pushed to GitHub.

## Post-deploy checks
1. No CSP violations in the console (especially the theme script) and no 404s (`/favicon.svg`, `/George_Ekramy_CV.pdf`, `/robots.txt`, `/site.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/george-ekramy.vcf`).
2. Theme persists after reload and there is no light/dark flash before paint.
3. CV downloads with the right filename, **Save contact** downloads a `.vcf` that opens in the address book, both project demos, LinkedIn and GitHub open in a new tab.
4. Mobile menu: opens, traps Tab, closes on Escape and returns focus to the menu button.
5. Check 320 px and 390 px for horizontal overflow.
6. Footer "Reduce motion": ambient decoration stops, every section and number is still visible; turning it off restores the animation.
7. Share preview: once `og:image`/`twitter:image` use the absolute domain, switch `twitter:card` back to `summary_large_image` (it is `summary` while no image URL exists) and check a link in a card debugger.

## Still needs the final domain
- `link rel="canonical"` and `og:url` in `index.html`.
- The 1200 × 630 share image is already generated at `public/og-image.png` (and `public/apple-touch-icon.png` is in place). Once the domain is known, add these to `<head>`:

```html
<link rel="canonical" href="https://your-domain/" />
<meta property="og:url" content="https://your-domain/" />
<meta property="og:image" content="https://your-domain/og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="George Ekramy — AI and machine learning portfolio" />
<meta name="twitter:image" content="https://your-domain/og-image.png" />
```

- Change `twitter:card` in `index.html` from `summary` to `summary_large_image` in the same edit (the comment above the tag says so).
- A `Sitemap:` line in `public/robots.txt` and a `sitemap.xml`.

See `CHANGELOG.md` for what changed, and `TESTING.md` / `ACCESSIBILITY.md` for verification notes.
