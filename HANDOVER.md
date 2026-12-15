> **Current build (30 Nov 2026):** This folder contains the AI/ML redesign with 29 languages. The sections below describe the earlier single-file build and are kept because several decisions still hold (no microphone/getUserMedia, no WCAG conformance claim, no 'no cookies' claim, certificate Verify links go to LinkedIn, CSP/hash rules). For the current file map, commands and deploy steps see README.md; for changes see CHANGELOG.md and TESTING.md.

# Handover — George Ekramy Portfolio

**Prepared:** 28 November 2026; deployment pass 29 November 2026
**Project root:** `D:\CV Website Instinct` (the pre-redesign copy is in `D:\CV Website`)
**Entry point:** `src/main.jsx` → `src/Portfolio.jsx`
**Status:** Builds cleanly, 83/83 tests passing; ready for a host once the final domain is chosen (canonical, `og:url` and sitemap still need the URL; the 1200x630 share image is already in `public/og-image.png`).

This document is for whoever maintains the site next. `README.md` covers setup and usage; this file records decisions, recent changes, and the operational details that are easy to lose.

**Current content (30 Nov 2026):** the page follows the downloadable CV - hero summary, Experience, Education (BSc and STEM diploma, with coursework), Projects, Skills, Credentials (certifications, leadership, languages) and Contact. Sentences live in `src/locales/*.json` (29 languages; Arabic, Urdu, Hebrew and Persian are RTL); dates, organisations, education entries and tools live in `src/data.js`. The desktop nav breakpoint is 1040 px so six sections fit in every language. Reading aids: a decorative `01`-`06` rail from 1280 px up, numbered bullets, and one accented summary line per entry. The contact block offers the CV as a PDF, the same details as a `.vcf` (email, phone, LinkedIn, GitHub, location), and the printed page starts with the same line; past 1,200 px a back-to-top button appears. Ambient motion is on by default and pauses off-screen, in background tabs, with `prefers-reduced-motion`, or via the footer **Reduce motion** control; the calm path keeps every panel and every number. Printing gives a white 9-page A4 document (Chrome preview) without nav, rail, form or animation.

---

## 1. What this is

A static, single-page portfolio built with Vite 6 and React 19. There is no backend, no router and no CMS. All content lives in plain objects (sentences in `src/locales/*.json`, facts in `src/data.js`); all styling is hand-written in `src/index.css`. Tailwind was removed on 29 Nov 2026 after a sweep showed the build output was byte-identical without it; `lightningcss` is declared directly because `build.cssMinify` uses it.

The visual signature is a fixed full-viewport canvas behind the content that morphs between four scenes as the visitor scrolls. The rest of the design is editorial: large serif italic accents, a mono metadata layer, thin rules and restrained colour.

---

## 2. Latest revision — what changed

*Historical: this section documents the pre-redesign revision. See `CHANGELOG.md` for the current build.*

These are the most recent deliberate changes. Do not "restore" the removed pieces without checking with the owner.

### Removed: Security Lab section

- The entire “Think like the attacker” / Security Lab section was removed, along with its components, data, CSS and navigation entry.
- The hero’s “Run the audit” link was removed with it.
- Section numbering was closed up: Experience `01`, Projects `02`, Audio `03`, Skills `04`, Credentials `05`, Contact `06`.
- The canvas `shield` scene was reassigned to **Credentials** rather than being deleted, so the four-scene system still has a home.
- Keyboard shortcut copy no longer mentions “audit tabs”.

### Changed: Audio section

- The interactive Web Audio sandbox (preset buttons, waveform switching, real oscillators and microphone capture) was removed.
- It was replaced by `AudioPreview`: a silent, animated canvas spectrum that is purely decorative, plus a prominent **Open the live project** button to `https://cm1010-music-visualizer.vercel.app`.
- Copy makes the distinction explicit: the preview is visual only; the live deployment loads local audio files and runs the full signal chain.
- Do **not** reintroduce `getUserMedia`, microphone permissions, oscillators or playback controls here. The only Web Audio left in the app is the optional UI click tone in `playTone`.

### Changed: Credentials

- Every certificate row now has a **Verify ↗** link.
- All verification links point to the LinkedIn profile (`https://www.linkedin.com/in/george-ekramy/`), not to per-certificate credential URLs. If the owner supplies direct credential URLs later, add a `verify` field per certificate in `CERTIFICATIONS` and use it instead of `PROFILE.linkedin`.
- The certificate row layout was rebuilt as a three-column grid (index / body / side) that stacks cleanly on mobile.
- The profile LinkedIn URL was normalised to the trailing-slash form.

### Removed claims

- The WCAG 2.2 **AAA** claim was removed everywhere (ticker, footer, contact note, CSS comments). Do not reintroduce a conformance claim without an audit.
- The “no cookies” claim was removed. The site sets no cookies, but the copy no longer makes that promise.
- The footer ticker now lists only factual focus areas.

### Added: motion and icon polish

- `MorphIcon` stacks an “on” and “off” Lucide icon and cross-fades/rotates/scales between them. Used for theme (sun/moon/monitor), motion (sparkles/zap-off) and sound (volume on/off).
- The mobile hamburger is now three spans inside `.menu-toggle-box`; opening rotates the outer bars into an X and collapses the middle bar.
- Animation amplitude and speed were increased across reveals, the marquee, orbit rings, pulse dots, hover lifts and the canvas morph.
- Reduced motion now also collapses CSS animation and transition durations globally via `[data-motion="reduced"]` rules, in addition to stopping JS loops.

### Fixed

- Tailwind utilities were being overridden because element resets were unlayered. Resets now sit in `@layer base`, so margin/padding/display utilities work as expected. (Tailwind itself was removed on 29 Nov 2026; this note is kept for history.)
- Small hit targets in the hero meta row, footer links, contact values, certificate verify links, filter chips and scroll cue were enlarged to a 48 × 48 px minimum; header icon buttons, theme buttons and the compact CTA were bumped to match.
- The section order used by the scroll spy and mobile menu now matches the DOM. Credentials sits before Contact, so Contact keeps its nav highlight and the mobile menu numbers (05 Credentials, 06 Contact) match the section headings.
- Unused Lucide imports were removed.

---

## 3. Architecture

### Boot sequence

1. `index.html` runs a tiny inline script that reads `ge-theme` from `localStorage`, falls back to the OS colour scheme, sets `data-theme` on `<html>`, and syncs `<meta name="theme-color">`.
2. `src/main.jsx` imports the bundled fonts and mounts `<Portfolio />`.
3. `Portfolio` initialises theme, motion, sound, active section and overlay state, then wires global effects.

### State owned by `Portfolio`

| State | Purpose |
| --- | --- |
| `theme` | `light` / `dark` / `oled`; written to `ge-theme` and `<html data-theme>` |
| `reduced` | Motion preference; written to `ge-motion` only on explicit toggle |
| `sound` | Interface tones; written to `ge-sound` |
| `activeSection` | Drives nav highlighting, the section rail and the canvas scene |
| `menuOpen` | Mobile dialog |
| `shortcutsOpen` | Shortcuts dialog |
| `live` | Message for the global `role="status"` live region |

`useCairoTime` renders a live Cairo clock in the header/mobile menu and is isolated so it does not re-render the page.

### Scroll spy and canvas

- `ALL_SECTIONS` is the single source of truth for anchors and scenes.
- A scroll listener (rAF-throttled) picks the section whose top is above 35% of the viewport and sets `activeSection`.
- `FluidCore` receives `theme`, `reduced` and `scene`. Scene changes interpolate parameters rather than hard-cutting; the renderer also reacts to pointer movement.
- Under reduced motion, `FluidCore` draws one static frame per scene/theme change and does not start a loop.
- Canvas is decorative and marked `aria-hidden`; the hero HUD provides a text equivalent of the current scene.

### Reveal system

- Elements with `data-reveal` start slightly translated and transparent.
- An `IntersectionObserver` adds `.is-visible`.
- If reduced motion is on or `IntersectionObserver` is unavailable, all reveals are shown immediately. This is the important fallback: content must never depend on animation to become visible.

### Sound

`playTone(kind)` lazily creates a single `AudioContext` on first interaction, plays a short sine envelope, and silently no-ops if the API is unavailable or blocked. The context is closed on unmount.

---

## 4. File map

*Historical map for the pre-redesign build. Current map: `README.md` → Structure.*

| File | Responsibility |
| --- | --- |
| `src/Portfolio.jsx` | Data (`PROFILE`, `EXPERIENCE`, `PROJECTS`, `SKILL_GROUPS`, `CERTIFICATIONS`, `EXTRAS`), all components, hooks, canvas, dialogs, root state |
| `src/index.css` | `@font-face` fallbacks, tokens, theme blocks, resets in `@layer base`, layout, components, animation/morph/hamburger styles, reduced-motion overrides |
| `src/main.jsx` | Font imports and React root |
| `index.html` | Meta/OG/Twitter tags, pre-paint theme script, noscript fallback |
| `vite.config.js` | React plugin, latin-font preload, lightningcss minify, test/dev/preview ports |
| `public/George_Ekramy_CV.pdf` | Downloadable CV |
| `public/_headers` | Netlify/Cloudflare headers |
| `vercel.json` | Vercel headers |
| `public/robots.txt` | Crawler policy |

Component groups in `Portfolio.jsx`, in order: primitives (`MorphIcon`, `ThemeSwitcher`, announcer helpers) → `FluidCore` / `CoreHud` → header/mobile menu → hero → ticker → section heading → experience → projects → audio → skills → certifications → contact → footer → shortcuts modal → scroll rail/progress → `Portfolio`.

---

## 5. Common maintenance tasks

### Change copy or a role

Edit the relevant object at the top of `src/Portfolio.jsx`. Keep bullets in sentence case and avoid adding unverifiable claims.

### Replace the CV

Overwrite `public/George_Ekramy_CV.pdf`. If the filename changes, update the hero download link (`href` and `download`) in `Hero`.

### Add a section

1. Add the component and render it in `Portfolio`.
2. Add `{ id, label, scene }` to `ALL_SECTIONS`. `NAV` is derived from it automatically; if the section should stay out of the header nav, add its id to the filter in the `NAV` derivation.
3. Add the matching `id` to the `<section>`.
4. Update section index numbers in the `SectionHead` calls.
5. The footer “Explore” list derives from `ALL_SECTIONS`, so it updates automatically. Keep `ALL_SECTIONS` in DOM order — the scroll spy depends on it.

### Add a theme token

Add the variable to the `:root` block and to each `[data-theme="..."]` block in `src/index.css`. Prefer tokens over hard-coded colours in components; the few `border-white/10` utilities inside dark panels are intentional.

### Change the canvas

`FluidCore` contains the scene parameter table and the draw loop. Keep the `reduced` early-exit and the `aria-hidden` canvas. If you add a scene, extend `SCENES` and map a section to it.

### Update the CSP hash

Any edit to the inline theme script in `index.html` invalidates the hash in `public/_headers` and `vercel.json`. Regenerate it with the command in `README.md` and update both files.

---

## 6. Design system notes

- **Themes:** `light`, `dark` (default) and `oled`. OLED uses pure black surfaces and slightly reduced panel contrast; keep text contrast intact.
- **Type:** Inter Variable for UI, JetBrains Mono Variable for metadata/labels, Instrument Serif for italic display accents. All self-hosted through `@fontsource`; do not add Google Fonts links.
- **Colour:** one accent token (`--accent`) plus neutral text tiers (`--text-1/2/3`). Status colours (success/error) are separate tokens.
- **Motion:** shared easing variables (`--ease-out`, etc.) and reveal distances. Prefer adding animation to `decor-anim` layers that are `aria-hidden`, and always provide a reduced-motion path.
- **Icon morphs:** `.morph-icon` layers are absolutely stacked; the wrapper needs a fixed size. Keep both icons the same optical size.
- **Hamburger:** `.menu-toggle-box` spans are positioned by CSS. If you change bar count, update the `:nth-child` transforms.

---

## 7. Accessibility — implementation notes

- Skip link targets `#main`; the main landmark wraps all sections after the header.
- Primary nav supports Arrow/Home/End focus movement; the skill filters and skill grid use a roving tabindex with the same keys.
- Mobile menu and shortcuts dialog both trap Tab, close on Escape and restore focus to the trigger.
- Shortcuts are suppressed while focus is in an input, textarea or select, and while a dialog is open (except `?` and Escape).
- Form fields use `aria-invalid` and `aria-describedby`; the first invalid field receives focus on submit.
- Announcements go through a single polite live region with a 7-second clear timer; form status has its own live region.
- All decorative icons/canvas layers are `aria-hidden`.
- Tested at 320 px and 390 px with zero horizontal overflow. Every visible control was measured at 48 × 48 px or larger after the hit-area pass; short text links use padded hit areas so the layout stays compact.

No formal WCAG conformance audit has been performed. The copy deliberately avoids claiming AAA or full AA conformance.

---

## 8. Security posture and limits

- The contact form is a **mailto draft builder**, not a message sender. It validates locally, then sets `window.location.href` to a `mailto:` URL with encoded subject/body.
- Honeypot submissions are discarded silently and show a neutral success state.
- Rate limiting is client-side only (3 per 15 minutes in `localStorage`). It is trivially bypassable and exists to stop casual repeated clicks, not determined abuse. A real contact endpoint would need server-side validation, spam protection and rate limiting.
- No `dangerouslySetInnerHTML`; no user HTML is rendered.
- External links use `rel="noopener noreferrer"`.
- The CSP allows one hashed inline script and inline styles. `style-src 'unsafe-inline'` is required by React inline styles; removing it would mean refactoring dynamic styles to CSS variables/classes.
- `Permissions-Policy` disables camera, microphone, geolocation, payment and USB. This is consistent with the removal of microphone capture.
- No analytics, ads, pixels, third-party scripts or remote fonts.

---

## 9. Deployment

### Vercel

Import the repo, framework preset Vite, build `npm run build`, output `dist`. `vercel.json` applies headers and asset caching.

### Netlify / Cloudflare Pages

Build `npm run build`, publish `dist`. `public/_headers` is copied to `dist/_headers`.

### GitHub Pages

Publish `dist`. Header files are ignored. If serving from a subpath, set `base` in `vite.config.js` and update the absolute `/favicon.svg` and `/George_Ekramy_CV.pdf` references.

### Post-deploy checks

1. Load the deployed URL and confirm no CSP violations in the console (especially the theme script).
2. Verify the CV downloads, the vCard downloads and opens in the address book, the audio project opens, LinkedIn and GitHub open in a new tab, and the certificate cards work.
3. Open the site in Chrome's Application panel and confirm `site.webmanifest`, `icon-192.png` and `icon-512.png` load and the page is installable.
4. Re-run the mobile checks at 320 px and 390 px on the real host.
5. Confirm the theme persists after reload and that the pre-paint script prevents a flash.
6. Check that `robots.txt` is reachable and that no staging `noindex` remains.

---

## 10. QA evidence

*Historical: this is the evidence for the pre-redesign build. Current numbers (79 tests, 87-load narrow matrix, 27 axe runs, print and header harnesses) are in `TESTING.md`.*

Verified in this build with headless Chrome (Playwright scripts kept outside the repo):

- Production build succeeds; current bundle ≈ 276 kB JS before gzip (≈ 86 kB gzip; fonts and CSS emitted separately).
- No console errors or page errors on load, theme/motion/sound toggles, menu, dialog or form interaction.
- Zero horizontal overflow at 320 px, 390 px and 1440 px.
- Theme cycle and persistence across reload confirmed.
- `data-motion="reduced"` confirmed after toggling; content remains visible.
- Mobile menu and `?` dialog open, trap focus and close on Escape.
- Certificate side column fits within a 390 px viewport.
- Interactive target audit returned no visible controls below 48 × 48 px at 320 px, 390 px or 1600 px after the hit-area fixes.
- Scroll spy verified section by section; Contact keeps its nav highlight and the canvas scene matches Credentials/Contact.
- Screenshots reviewed in light, dark and OLED at desktop and mobile widths.

The `.shots/` folder contains local QA screenshots and is gitignored. Delete it before packaging the project if a clean tree is preferred.

---

## 11. Known limitations and trade-offs

- **No server-side contact handling.** By design. If the owner wants inbound messages without an email client, add a form endpoint (with server-side validation, spam protection and rate limiting) and update the privacy copy.
- **Certificate verification is profile-level.** All certificate cards go to LinkedIn because per-credential URLs were not supplied.
- **CSP uses `'unsafe-inline'` for styles.** Required by inline React style attributes.
- **OG/Twitter metadata has no `og:url`, `og:image` or canonical URL.** These need the final domain; add them once deployed.
- **No sitemap.** Add one when the domain is fixed.
- **The audio preview is silent.** This is intentional; it is a visual placeholder, not a player.
- **Canvas cost.** The core renders continuously except under reduced motion or when the document is hidden. On very low-end devices, reduced motion is the escape hatch.
- **Interface sounds are off by default.** They require a user gesture and are not part of the content.

---

## 12. Suggested next steps

1. Deploy to the chosen host and add the final URL to `index.html` (`og:url`, canonical) and `robots.txt`.
2. Reference the existing 1200 × 630 `public/og-image.png` in `og:image` / `twitter:image` (absolute URLs, so they wait for the domain) and switch `twitter:card` back to `summary_large_image` at the same time.
3. If direct certificate URLs become available, extend `CERTIFICATIONS` with `verify` links.
4. Consider a real contact endpoint if email-client drafts prove too much friction.
5. Optionally replace inline dynamic styles with CSS custom properties to tighten the CSP.
6. Run a formal accessibility audit (axe + manual keyboard/screen-reader pass) before making any conformance claim.

---

## 13. Handover checklist

- [x] Source builds with `npm run build`.
- [x] All content objects documented and centralised.
- [x] CV PDF present and linked.
- [x] Security Lab fully removed; no dead references.
- [x] Audio sandbox removed; external project linked.
- [x] Certificate Verify links wired to LinkedIn.
- [x] Unverified WCAG/cookie claims removed.
- [x] Reduced-motion and keyboard paths verified.
- [x] Security/caching headers added for Vercel and Netlify-style hosts.
- [x] `README.md` and this handover written.
- [ ] Final domain, canonical URL and OG image added after deployment.
- [ ] Deployed URL re-tested (headers, CSP, downloads, links).
