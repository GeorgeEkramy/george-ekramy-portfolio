import fs from 'node:fs'
import path from 'node:path'
import { render, fireEvent } from '@testing-library/react'
import { I18nProvider } from '../src/i18n.jsx'
import { Hero } from '../src/components/Hero.jsx'
import { MotionToggle } from '../src/components/MotionToggle.jsx'
import { Projects } from '../src/components/Projects.jsx'
import en from '../src/locales/en.json'
import { CERTIFICATIONS, PROJECTS, SKILL_GROUPS, SPOKEN } from '../src/data.js'
import { setMotionOff } from '../src/motion.js'

const css = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8')
const main = fs.readFileSync(path.resolve(__dirname, '../src/main.jsx'), 'utf8')
const hero = fs.readFileSync(path.resolve(__dirname, '../src/components/Hero.jsx'), 'utf8')
const portfolio = fs.readFileSync(path.resolve(__dirname, '../src/Portfolio.jsx'), 'utf8')

const finalCounters = () =>
  [PROJECTS.length, CERTIFICATIONS.length, SPOKEN.length].map((n) => n.toLocaleString('en'))

const deferIntersection = () => {
  const had = 'IntersectionObserver' in window
  const previous = window.IntersectionObserver
  window.IntersectionObserver = class Deferred {
    observe() {}
    disconnect() {}
  }
  return () => {
    if (had) window.IntersectionObserver = previous
    else delete window.IntersectionObserver
  }
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en'
  setMotionOff(false)
  delete document.documentElement.dataset.fx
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

describe('project cards', () => {
  it('shows the new GitHub repositories with full descriptions, repo links and no date', () => {
    const { container } = render(
      <I18nProvider>
        <Projects />
      </I18nProvider>,
    )
    const cards = [...container.querySelectorAll('.project')]
    expect(cards).toHaveLength(PROJECTS.length)
    for (const project of PROJECTS.filter((p) => !p.start)) {
      const link = container.querySelector(`.project a[href="${project.repo}"]`)
      expect(link, project.id).toBeTruthy()
      const card = link.closest('.project')
      expect(card.querySelector('.card-meta'), project.id).toBeNull()
      expect(card.querySelector('.card-title').textContent).toBe(project.title)
      expect(card.querySelector('.card-text').textContent).toBe(en[`proj.${project.id}.blurb`])
      expect(card.querySelectorAll('.bullets li')).toHaveLength(project.bullets)
      expect(link.textContent).toContain(en['proj.repo'])
      expect(link.textContent).toContain(project.repoLabel)
      const icon = link.querySelector('svg.lucide-github')
      expect(icon, project.id).toBeTruthy()
      expect(icon.getAttribute('aria-hidden')).toBe('true')
      expect(icon.getAttribute('width')).toBe('17')
      if (project.demo) {
        const demo = card.querySelector(`.project-links a[href="${project.demo}"]`)
        expect(demo, project.id).toBeTruthy()
        expect(demo.textContent).toContain(en['proj.open'])
      }
    }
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

describe('sunlit palette', () => {
  const themeBlock = (name) => {
    const match = css.match(new RegExp(`html\\[data-theme='${name}'\\][^{]*\\{([\\s\\S]*?)\\}`))
    expect(match, name).toBeTruthy()
    return match[1]
  }
  const token = (block, name) => block.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim()
  const hexes = (value) => value.match(/#[0-9a-fA-F]{6}/g) || []
  const expand = (hex) => (hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex)
  const toRgb = (hex) => [0, 2, 4].map((i) => parseInt(expand(hex).slice(1 + i, 3 + i), 16) / 255)
  const luminance = (hex) => {
    const [r, g, b] = toRgb(hex).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  it('gives all three themes five distinct accents and their own gradient stops', () => {
    for (const name of ['dark', 'oled', 'light']) {
      const block = themeBlock(name)
      const accents = ['--a', '--b', '--c', '--d', '--e'].map((key) => token(block, key))
      for (const accent of accents) expect(accent, name).toMatch(/^#[0-9a-f]{6}$/i)
      expect(new Set(accents).size, name).toBe(5)
      expect(hexes(token(block, '--grad-text')).length, name).toBeGreaterThanOrEqual(4)
      expect(hexes(token(block, '--grad-btn')).length, name).toBeGreaterThanOrEqual(3)
      if (name !== 'oled') expect(token(block, '--grad-text'), name).not.toBe(token(themeBlock(name === 'dark' ? 'light' : 'dark'), '--grad-text'))
    }
  })

  it('keeps body text, links and every gradient stop at or above WCAG AA (text at AAA)', () => {
    for (const name of ['dark', 'oled', 'light']) {
      const block = themeBlock(name)
      const read = (key) => token(block, key)
      const pairs = [
        ['--text', '--bg', 7],
        ['--text', '--bg-2', 7],
        ['--text-2', '--bg', 7],
        ['--text-2', '--bg-2', 7],
        ['--text-3', '--bg', 7],
        ['--text-3', '--bg-2', 7],
        ['--a-text', '--bg', 4.5],
        ['--a-text', '--bg-2', 4.5],
      ]
      for (const [fg, bg, min] of pairs) {
        expect(contrast(read(fg), read(bg)), `${name} ${fg} on ${bg}`).toBeGreaterThanOrEqual(min)
      }
      expect(contrast(read('--on-accent'), read('--a-solid')), `${name} button ink`).toBeGreaterThanOrEqual(4.5)
      for (const stop of hexes(read('--grad-text'))) {
        expect(contrast(stop, read('--bg')), `${name} grad text ${stop}`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(stop, read('--bg-2')), `${name} grad text ${stop} on bg-2`).toBeGreaterThanOrEqual(4.5)
      }
      for (const stop of hexes(read('--grad-btn'))) {
        expect(contrast(read('--on-accent'), stop), `${name} grad button ${stop}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('marks the hero aurora and confetti, and the cursor aura, as decorative', () => {
    const { container } = render(
      <I18nProvider>
        <Hero />
      </I18nProvider>,
    )
    const aurora = container.querySelector('.aurora')
    expect(aurora.getAttribute('aria-hidden')).toBe('true')
    expect(aurora.querySelectorAll('.blob')).toHaveLength(5)
    expect(aurora.querySelectorAll('.joy-bit')).toHaveLength(14)
    expect(portfolio).toMatch(/className="cursor-aura"\s+aria-hidden="true"/)
  })

  it('stops every sunlit animation and hides the pointer aura in calm mode', () => {
    const reducedBlock = () => css.slice(css.indexOf('@media (prefers-reduced-motion: reduce) {\n  .cursor-aura'))
    const calm = css.slice(css.lastIndexOf("/* calm mode:"), css.indexOf('@media (prefers-reduced-motion: reduce) {\n  .cursor-aura'))
    for (const selector of [".cursor-aura", ".joy-bit", ".aurora::before", ".section::before", ".contact-panel::before", ".footer::before", ".art::before", ".btn-primary", ".btn-primary::after", ".cred-go", ".hero-accent .word-in", ".timeline::before"]) {
      expect(calm, selector).toContain(selector)
    }
    expect(css).toMatch(/\.section \{[^}]*overflow-x: clip;/)
    expect(reducedBlock()).toContain('.btn-primary,')
    expect(calm).toMatch(/html\[data-fx='0'\] \.cursor-aura \{\s*display: none;/)
    expect(calm).toMatch(/html\[data-fx='0'\] \.joy-bit \{[\s\S]*?animation: none !important;/)
    expect(calm).toContain('animation: none !important')
  })

  it('gives the lite tier, reduced motion, forced colours and print static fallbacks', () => {
    const lite = css.slice(css.lastIndexOf("/* lite tier:"), css.lastIndexOf('/* calm mode:'))
    expect(lite).toMatch(/html\[data-fx='1'\] \.cursor-aura \{\s*display: none;/)
    expect(lite).toMatch(/html\[data-fx='1'\] \.joy-bit \{\s*animation: none;/)
    expect(lite).toMatch(/html\[data-fx='1'\] \.section::after \{\s*display: none;/)

    const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.cursor-aura,\s*\.joy-bit \{\s*display: none !important;/)
    expect(reduced).toContain('animation: none !important')
    expect(reduced).toContain('.hero-accent .word-in')

    const forced = css.slice(css.lastIndexOf('@media (forced-colors: active)'))
    expect(forced).toContain('CanvasText')
    expect(forced).toMatch(/\.card::after[\s\S]*?display: none !important;/)

    const print = css.slice(css.lastIndexOf('@media print'))
    expect(print).toMatch(/\.cursor-aura,\s*\.joy-bit/)
    expect(print).toContain('.section::before')
    expect(print).toContain('.card::after')
    expect(print).toContain('-webkit-text-fill-color: currentColor !important')
    expect(print).toContain('background: none !important')
    expect(print).toContain('.brand-mark')
  })
})

describe('calm counters', () => {
  const values = (container) => [...container.querySelectorAll('.counter b')].map((b) => b.textContent)

  it('snap when the Reduce motion control is switched on and do not replay on resume', () => {
    const restore = deferIntersection()
    try {
      const { container } = render(
        <I18nProvider>
          <MotionToggle />
          <Hero />
        </I18nProvider>,
      )
      expect(values(container)).toEqual(['0', '0', '0'])
      const toggle = container.querySelector('.motion-toggle')
      fireEvent.click(toggle)
      expect(toggle.getAttribute('aria-pressed')).toBe('true')
      expect(values(container)).toEqual(finalCounters())
      fireEvent.click(toggle)
      expect(toggle.getAttribute('aria-pressed')).toBe('false')
      expect(values(container)).toEqual(finalCounters())
    } finally {
      restore()
    }
  })

  it('show their final values at mount when the OS prefers reduced motion', () => {
    const restore = deferIntersection()
    const hadMatch = 'matchMedia' in window
    const previousMatch = window.matchMedia
    window.matchMedia = (query) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })
    try {
      const { container } = render(
        <I18nProvider>
          <Hero />
        </I18nProvider>,
      )
      expect(values(container)).toEqual(finalCounters())
    } finally {
      if (hadMatch) window.matchMedia = previousMatch
      else delete window.matchMedia
      restore()
    }
  })
})
