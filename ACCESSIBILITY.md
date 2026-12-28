# Accessibility audit notes (WCAG 2.2)

Scope: the single-page portfolio, all three themes (light, dark, OLED), desktop (1440) and phone (390, 320) widths, English UI plus the other 28 UI languages (strings only).
Tested with: axe-core (rules incl. color-contrast-enhanced, target-size), Lighthouse 13.6 (accessibility 100), scripted keyboard traversal, text-spacing override, reflow at 320 px, reduced-motion emulation, and a computed contrast check of every text colour against its worst-case background (glass over the tinted ambient layer). Not tested: real screen readers (NVDA, JAWS, VoiceOver, TalkBack), real iOS Safari, Firefox. Treat those as open items before publishing a claim.

Statement: this page meets every criterion below marked "Met" as tested. It does NOT meet every AAA criterion. The "Not met" rows are listed honestly. This document is an audit record, not a certification or a formal conformance claim.

## Re-audit after the sunlit theme (29 Dec 2026)
axe-core 4 (WCAG 2.0/2.1/2.2 A and AA tags) against the built page served with the production CSP and the full motion tier: 0 violations in seven views — sunlit light 1440, dark 1440, OLED 1440, light 1440 with the assistant open, Arabic light 390, light 1440 calm mode and light 1440 lite tier — each with every panel revealed. The same views were re-run with the `color-contrast-enhanced` (AAA) rule: 0 violations. Where text sits on a gradient or translucent layer axe still reports `color-contrast` as "incomplete" (1 node per view; 33–34 passes on the WCAG run and 1 pass on the AAA run); those nodes are covered by the measured token ratios in 1.4.6 below. A fresh visitor now gets the sunlit light theme even when the OS asks for dark; the toggle cycles light → dark → OLED with persisted `ge-theme` and matching `theme-color` (`#FFF7E8` / `#1B120B` / `#000000`), and tampered storage falls back to light. Full-tier motion ran the aurora ribbons, blobs, confetti, section orbs and gradient text; moving the pointer changed `--lxn` from -0.378 to -0.523 and moved the aura `::before` left from 447.8 px to 343.4 px. Calm mode and OS reduced motion booted at `data-fx="0"` with the aura and confetti hidden and animated layers stopped, counters already at 12/7/3 and 0 unrevealed panels; the lite tier booted at `data-fx="1"` with `data-lite`, no aura or blob/ribbon motion and all 12 projects intact. Forced colours flattened gradient text to CanvasText and kept the menu bars white; print gave white paper, hid all decoration, header, rail, chat and filters and kept all 12 projects; with JavaScript disabled the noscript fallback painted espresso ink on `#fff7e8` with `#a82d06` links. Arabic, Hebrew, Farsi and Urdu at 390 px stayed `dir="rtl"` with 0 px overflow. 0 external requests, 0 exceptions, 0 console errors, 0 CSP violations. The favicon SVG/ICO, apple-touch and 192/512 px icons, 1200 x 630 `og-image.png` and both docs screenshots were regenerated from the sunlit light theme. Not re-tested in this pass: real screen readers, Lighthouse, Firefox/iOS, the full 29-language visual sweep.

## Re-audit after the prism-joy redesign (26 Dec 2026)
axe-core 4 (WCAG 2.0/2.1/2.2 A and AA tags) against the built page served with the production CSP and the full motion tier: 0 violations in five views — English dark 1440, English light 1440, English dark 1440 with the assistant open, English light 1440 in calm mode, and Arabic OLED 390, each with every panel revealed. Where text sits on a gradient or translucent layer, axe reports `color-contrast` as "incomplete" (385, 384, 393, 384 and 220 nodes respectively); those are covered by the computed worst-case ratios in 1.4.6 below, measured against the glass over the darkest/brightest ground and against every gradient stop. Every gradient text stop is at least 7.7:1 on every ground and glass; the lowest primary-button stop is 7.1:1 (light) and 9.6:1 (dark/OLED). Calm mode (`data-fx="0"`) and reduced motion stop every new animation and hide the pointer aura, the lite tier and forced-colours/print fallbacks were verified in the same pass, Arabic at 390 px has no horizontal overflow under `dir="rtl"`, and a 28-cell matrix (en/ar/he/fa/ur/ta/de x 320/390/1440/2560, before and after scroll) found no overflow. The SVG/PNG icons and `og-image.png` were regenerated from the new palette; print emulation shows white paper, ink text, five projects and no decoration. Not re-tested in this pass: real screen readers, Lighthouse, the full 29-language visual sweep and Firefox/iOS.

## Re-audit after the five-tool Lab (16 Dec 2026)
axe-core 4 (WCAG 2.0/2.1/2.2 A and AA tags) against the built page served with the production CSP: 0 violations in eight views — English dark and light at 1440, English dark at 1440 with the assistant panel open, Arabic/light 1440, English/light calm mode 1440, and English/light, English/dark and Arabic/dark at 390. Where text sits on a gradient or translucent layer, axe reports contrast as "incomplete"; 1,251 such nodes across seven fully revealed views were resolved analytically by stacking every translucent stop on its solid base. All pass; the lowest ratio is 4.66:1 (the light-theme section-rail index, 10.24 px, opacity 0.78; AA minimum 4.5). Both tools added in Lab v2 are text-first: the classifier is labelled ranges with `aria-valuetext`, a `role="status"` summary and no canvas; the cart-pole canvas is `aria-hidden` with a `role="status"` text equivalent and plays out in one frame in calm mode. Print emulation in dark theme was checked in the same pass with the Web filter active (2 of 5 projects on screen): white paper, dark text, header/rail/filters/assistant hidden, all five projects listed, the Lab panels and canvases laid out. Not re-tested in this pass: real screen readers, the 8-locale × 3-theme sweep and the 27-run axe sweep from the original audit above.

## Not met or only partly met (read this first)
| Criterion | Status | Why |
|---|---|---|
| 3.1.5 Reading Level (AAA) | Not met | Copy is written for a recruiter audience and uses technical terms (reinforcement learning, preprocessing). No plain-language summary or reading-level check was done. |
| 3.1.4 Abbreviations (AAA) | Not met | "ACUD" is expanded in the experience entry. AI, ML, CV, HCIA-AI are not expanded at first use. |
| 3.1.3 Unusual Words (AAA) | Not met | Technical terms are not defined or glossed. |
| 1.4.8 Visual Presentation (AAA) | Partly met | Met: line height 1.6, a 72-character measure (`72ch`), no justified text, resize to 200%. Not met: users cannot pick arbitrary foreground/background colours (three fixed themes only). |
| 2.4.9 / 2.4.4 Link Purpose (AAA) | Met with a caveat | Every link name states its purpose. The certificate cards all open the same LinkedIn profile, not a per-certificate page; each name ends with "LinkedIn" so the destination is explicit. |
| 3.1.2 Language of Parts (AA) | Met | UI strings switch the page language. English blocks that stay English inside a translated page are marked `lang="en"`: project titles, employers, schools, certificate names and issuers, and activity organisers. A screen reader switches voice for those instead of reading "Smart Irrigation System" with a Japanese or Arabic voice. Course titles, tool and technology names are proper names and technical terms, which this criterion excepts. The contact fields use `dir="auto"`, so typed Arabic in an English page (and typed English in an Arabic page) reads in the correct direction; email stays `dir="ltr"`. |
| 3.2.5 Change on Request (AAA) | Met with a caveat | Nothing changes context without a user action. External links open a new tab and do not announce it. |
| Translations | Not reviewed | 28 of 29 UI languages are machine-written with no native review. Accuracy of those strings is not claimed. |

## Not applicable (no such content exists)
1.2.1, 1.2.2, 1.2.3, 1.2.4, 1.2.5, 1.2.6, 1.2.7, 1.2.8, 1.2.9 (no video or audio is embedded; project links go to external demos, which are outside this audit), 1.4.2 Audio Control, 1.4.7 Low or No Background Audio, 2.2.5 Re-authenticating, 2.2.6 Timeouts, 2.5.7 Dragging Movements, 3.3.7 Redundant Entry (one short form, nothing re-entered), 3.3.8 and 3.3.9 Accessible Authentication (no login), 2.5.4 Motion Actuation (tilt only decorates the hero, it triggers no function), 3.2.6 Consistent Help (no help mechanism; contact details are in one place).

## Perceivable
| Criterion | Status | Evidence |
|---|---|---|
| 1.1.1 Non-text Content | Met | Decorative icons are aria-hidden; the page has no informative images. Lighthouse and axe image/name rules pass. |
| 1.3.1 Info and Relationships | Met | Landmarks (header, nav, main, footer), one h1, ordered h2/h3, lists and labelled form fields. |
| 1.3.2 Meaningful Sequence | Met | DOM order equals visual order, also under RTL. |
| 1.3.3 Sensory Characteristics | Met | No instructions rely on shape, colour or position. |
| 1.3.4 Orientation | Met | No orientation lock. |
| 1.3.5 Identify Input Purpose | Met | autocomplete="name" and "email" on the form. |
| 1.3.6 Identify Purpose (AAA) | Met | Landmark roles are used; no custom regions. |
| 1.4.1 Use of Colour | Met | Errors have text and an icon; the active language is underlined and bold; the selected project filter is exposed as `aria-pressed="true"`, not by colour alone. |
| 1.4.3 Contrast (Minimum) | Met | axe: 0 violations in the sunlit re-audit (seven views incl. light/dark/OLED/chat/Arabic/calm/lite) and in 27 earlier runs (3 widths x 3 themes x en/ar/ta) with every panel revealed first. Text over translucent glass is reported as "incomplete" by axe and is covered by the measured ratios below. |
| 1.4.6 Contrast (Enhanced, AAA) | Met | axe color-contrast-enhanced: 0 violations in 6 earlier runs and 0 violations in the 7 sunlit views (1 incomplete node per view on glass/gradients). Worst-case ratios measured from the sunlit tokens: light, body text 8.71–15.93, accent text 6.01–6.48, error 8.56–9.23; dark body text 11.15–17.50, accent text 12.47–13.83, error 10.82–12.00; OLED body text 12.69–19.91, accent text 14.63–15.74, error 12.69–13.66. Every gradient text stop is 5.44 or higher on both theme grounds; primary button gradient stops with their ink: 5.02 (light) and 10.36 (dark/OLED) or higher. |
| 1.4.4 Resize Text | Met | rem-based; no clipping at 200% in the text-spacing test. |
| 1.4.5 Images of Text, 1.4.9 (AAA) | Met | No images of text. |
| 1.4.8 Visual Presentation (AAA) | Partly met | See the table at the top. |
| 1.4.10 Reflow | Met | No horizontal overflow at 320, 390, 1440 and 2560 px (measured). |
| 1.4.11 Non-text Contrast | Met | Form field borders use the text-3 colour (8.71:1 or higher on every sunlit theme ground); focus ring is 3 px in `--a-text` (6.01:1 or higher). |
| 1.4.12 Text Spacing | Met | Forced line-height 1.5, letter 0.12em, word 0.16em, paragraph 2em: no overflow, no clipped text boxes. |
| 1.4.13 Content on Hover or Focus | Met | No custom hover or focus popups. The theme button uses a native title only. |

## Operable
| Criterion | Status | Evidence |
|---|---|---|
| 2.1.1 / 2.1.3 Keyboard (AAA) | Met | All tab stops reachable (desktop and phone traversals), no traps; the mobile menu closes on Escape. |
| 2.1.2 No Keyboard Trap | Met | Same traversal test. |
| 2.1.4 Character Key Shortcuts | Met | The page has none. |
| 2.2.1 Timing Adjustable, 2.2.3 No Timing (AAA), 2.2.4 Interruptions (AAA) | Met | No time limits, no auto-updating content, no interruptions. The form rate limit (5 messages per 10 minutes) is a spam guard, not a session timeout, and the page shows how to proceed. |
| 2.2.2 Pause, Stop, Hide | Met | Ambient decoration runs by default but is purely decorative (`aria-hidden`), stops with the OS reduced-motion setting or the footer "Reduce motion" control, and pauses automatically once it scrolls out of view or the tab is hidden. The same calm state is subscribed to by the hero counters (they snap to their final values) and the animated Lab tools (a running training loop, drift stream or cart-pole run stops when calm mode is turned on). No moving content carries information. Calm mode keeps every panel, number and static artwork. |
| 2.3.1 / 2.3.2 Three Flashes | Met | No flashing content. |
| 2.3.3 Animation from Interactions (AAA) | Met | Disabled by the OS reduced-motion setting and by the "Reduce motion" control in the footer. Measured: reduced motion gives data-fx=0 and 0 running animations; the hero counters show their final values without counting and running Lab loops stop when calm mode is turned on. The header transitions (the theme glyph rolling sun → half-disc → moon, and the menu bars folding into an X) use the same path and collapse to about 1 µs under reduced motion, so the icons swap without movement. |
| 2.4.1 Bypass Blocks | Met | Skip link to main content. |
| 2.4.2 Page Titled | Met | Title is localised. |
| 2.4.3 Focus Order | Met | Traversal follows the visual order. |
| 2.4.4 Link Purpose (In Context) / 2.4.9 (AAA) | Met with caveat | See top table. The contact block's two offers are named by their visible text: the CV is a PDF download and "Save contact" downloads the same details as a `.vcf` for the address book. |
| 2.4.5 Multiple Ways | Met | Header nav, mobile menu, skip link, footer; the page is a single document. |
| 2.4.6 Headings and Labels | Met | Descriptive headings and labels. |
| 2.4.7 Focus Visible | Met | 3 px outline on every focusable element (measured across the keyboard traversal). The floating back-to-top link is only focusable once it is visible; while hidden it is `aria-hidden` with `tabindex="-1"`. |
| 2.4.8 Location (AAA) | Met | Current section shown with `aria-current="location"` in the desktop nav and the mobile sheet; the decorative rail mirrors it. |
| 2.4.10 Section Headings (AAA) | Met | Every section has a heading. |
| 2.4.11 / 2.4.12 Focus Not Obscured (min. and enhanced) | Met | scroll-padding keeps focused fields below the sticky header (checked at 1440 and 390). The skip link overlays the header only while it is itself focused. |
| 2.4.13 Focus Appearance (AAA) | Met | 3 px solid outline with 3 px offset, at least 3:1 against adjacent colours. |
| 2.5.1 Pointer Gestures, 2.5.2 Pointer Cancellation | Met | Single taps and clicks only; swipe/tilt/scroll responses are decorative. |
| 2.5.3 Label in Name | Met | Accessible names contain the visible text; axe `label-content-name-mismatch` passes in 27 runs (3 widths x 3 themes x en/ar/ta) plus a 39-run sweep (all 29 languages at 1440 px and 10 at 390 px), after the header brand's redundant `aria-label` was removed and the credential links were tidied: the issuer initials became a decorative icon and the name/issuer/date spans are separated by real whitespace so the readable text matches the `aria-label` token for token. |
| 2.5.5 Target Size (Enhanced, AAA) | Met | Measured: every button, nav item, field and language option is at least 44x44 CSS px (inline links inside sentences excepted). |
| 2.5.6 Concurrent Input Mechanisms | Met | Mouse, touch, keyboard all work together. |
| 2.5.8 Target Size (Minimum) | Met | Covered by 2.5.5. |

## Understandable
| Criterion | Status | Evidence |
|---|---|---|
| 3.1.1 Language of Page | Met | html lang follows the chosen language; dir flips for Arabic, Urdu, Hebrew and Persian. |
| 3.1.2 Language of Parts | Met | English proper-noun blocks carry `lang="en"`: project titles, employers, schools, certificate names and issuers, and activity organisers. Language buttons carry their own lang and dir. |
| 3.1.3 / 3.1.4 / 3.1.5 (AAA) | Not met | See top table. |
| 3.1.6 Pronunciation (AAA) | Not met | No pronunciation help for ambiguous words. |
| 3.2.1 / 3.2.2 On Focus / On Input | Met | Nothing changes on focus or input. |
| 3.2.3 Consistent Navigation, 3.2.4 Consistent Identification | Met | Single page, one nav. |
| 3.2.5 Change on Request (AAA) | Met with caveat | See top table. |
| 3.3.1 Error Identification | Met | Text errors, aria-invalid and aria-describedby; focus moves to the first bad field. |
| 3.3.2 Labels or Instructions | Met | Visible labels, minimum length hint, and a note explaining that the message is sent directly when the mail service is available and otherwise opens a draft in the visitor's email app. |
| 3.3.3 Error Suggestion | Met | Each error says what to enter. |
| 3.3.4 Error Prevention (Legal, Financial, Data) | Met | Client and endpoint enforce the same length, email-shape and control-character rules before sending; the same-origin endpoint validates and rate-limits every request, message content is not stored on the site or in the browser, and when delivery is unavailable the form opens a draft the visitor reviews and sends. |
| 3.3.5 Help (AAA) | Met | Instructions beside the form; the fallback shows the address and a copy button. |
| 3.3.6 Error Prevention (All, AAA) | Met | Same as 3.3.4: client and server validation before sending, no stored message content, and a reviewed draft whenever direct delivery is unavailable. |

## Robust
| Criterion | Status | Evidence |
|---|---|---|
| 4.1.2 Name, Role, Value | Met | axe button-name, link-name, label and aria-valid-attr pass; the full axe run in the CV content pass was clean. The project filter is a group of native buttons inside a labelled `role="group"`; the selected one carries `aria-pressed="true"`, and filtered-out cards use the `hidden` attribute so their state is real, not visual. |
| 4.1.3 Status Messages | Met | The contact form status uses `role="status"` (polite live region). The project filter has its own `role="status"` region that announces the visible count ("Showing {n} of {total}", localised, with locale digits) after a filter click; it is empty before the first click, so nothing is announced on page load. |

## Forced colours
Windows High Contrast and similar modes replace author backgrounds with the system Canvas colour, which would erase controls that rely on a background fill. Inside `@media (forced-colors: active)` the menu bars are painted with `CanvasText`, the current nav link and the current mobile-sheet row get a 2 px `CanvasText` outline, the active rail marker uses `Highlight`, and the floating back-to-top button keeps a `CanvasText` border. Emulated in Chrome at 1440 and 390 with `Emulation.setEmulatedMedia({ features: [{ name: 'forced-colors', value: 'active' }] })`: bars white in both views, current link and sheet row 2 px solid, rail marker visible, theme glyph stroke white, normal media unchanged.

## Not covered by this audit
Real assistive technology, Firefox, iOS Safari, real Windows High Contrast (only Chrome's forced-colours emulation was used), and the translated copy's accuracy.
