import fs from 'node:fs'
import path from 'node:path'
import { render } from '@testing-library/react'
import { I18nProvider } from '../src/i18n.jsx'
import { Hero } from '../src/components/Hero.jsx'
import { PROJECTS, SKILL_GROUPS } from '../src/data.js'

const css = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8')
const main = fs.readFileSync(path.resolve(__dirname, '../src/main.jsx'), 'utf8')
const hero = fs.readFileSync(path.resolve(__dirname, '../src/components/Hero.jsx'), 'utf8')

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en'
})

describe('editorial ticker', () => {
  it('is decorative and duplicated only so the loop has no seam', () => {
    const { container } = render(
      <I18nProvider>
        <Hero />
      </I18nProvider>,
    )
    const ticker = container.querySelector('.ticker')
    expect(ticker).toBeTruthy()
    expect(ticker.getAttribute('aria-hidden')).toBe('true')
    const rows = ticker.querySelectorAll('.ticker-row')
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toBe(rows[1].textContent)
    expect(ticker.querySelectorAll('a, button')).toHaveLength(0)
  })

  it('draws its items from the same data as the sections', () => {
    const { container } = render(
      <I18nProvider>
        <Hero />
      </I18nProvider>,
    )
    const items = [...container.querySelector('.ticker-row').children].map((li) => li.textContent)
    expect(items).toHaveLength(SKILL_GROUPS.length + PROJECTS.length)
    expect(new Set(items).size).toBe(items.length)
    for (const project of PROJECTS) expect(items).toContain(project.title)
  })

  it('takes the strip out of the accessibility tree instead of labelling it', () => {
    expect(hero).toContain('aria-hidden="true"')
    expect(hero).not.toMatch(/className="ticker"[\s\S]{0,120}role="marquee"/)
  })
})

describe('type refresh', () => {
  it('self-hosts both new faces so the CSP needs no font origin', () => {
    expect(main).toContain('@fontsource-variable/bricolage-grotesque')
    expect(main).toContain('@fontsource/instrument-serif/latin-400-italic.css')
    expect(main).toContain('@fontsource/instrument-serif/latin-ext-400-italic.css')
    expect(css).toContain("--font-display: 'Bricolage Grotesque Variable'")
    expect(css).toContain("--font-serif: 'Instrument Serif'")
  })

  it('keeps the Latin serif accent off right-to-left scripts', () => {
    expect(css).toMatch(/html:not\(:lang\(ar\)\):not\(:lang\(fa\)\):not\(:lang\(ur\)\):not\(:lang\(he\)\) \.hero-accent/)
  })

  it('stops the ticker for calm mode, reduced motion and print', () => {
    expect(css).toMatch(/html\[data-fx='0'\] \.ticker-track/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.ticker-track/)
    expect(css).toMatch(/@media print \{[\s\S]*?\.ticker \{\s*display: none/)
  })
})
