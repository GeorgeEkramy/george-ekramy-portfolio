import fs from 'node:fs'
import path from 'node:path'
import {
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCE,
  EXTRAS,
  PROFILE,
  PROJECTS,
  SECTIONS,
  SKILL_GROUPS,
  SPOKEN,
} from '../src/data.js'
import { range } from '../src/lib/format.js'
import en from '../src/locales/en.json'

const has = (key) => typeof en[key] === 'string' && en[key].trim().length > 0
const root = (file) => path.resolve(__dirname, '..', file)

describe('CV content coverage', () => {
  it('education entries carry the keys the section renders', () => {
    expect(EDUCATION.length).toBeGreaterThanOrEqual(2)
    for (const e of EDUCATION) {
      expect(has(e.degreeKey), `${e.id}: ${e.degreeKey}`).toBe(true)
      expect(has(e.place), `${e.id}: ${e.place}`).toBe(true)
      if (e.noteKey) expect(has(e.noteKey), `${e.id}: ${e.noteKey}`).toBe(true)
      if (e.coursework) expect(e.coursework.length).toBeGreaterThan(0)
    }
    expect(EDUCATION.some((e) => e.coursework && e.coursework.length >= 4)).toBe(true)
  })

  it('every data-driven sentence resolves in English', () => {
    for (const job of EXPERIENCE) {
      for (const k of ['role', 'summary']) expect(has(`exp.${job.id}.${k}`), k).toBe(true)
      for (let n = 1; n <= job.bullets; n++) expect(has(`exp.${job.id}.b${n}`), `b${n}`).toBe(true)
    }
    for (const p of PROJECTS) {
      expect(has(`proj.${p.id}.blurb`), p.id).toBe(true)
      for (let n = 1; n <= p.bullets; n++) expect(has(`proj.${p.id}.b${n}`), `b${n}`).toBe(true)
    }
    for (const g of SKILL_GROUPS) {
      expect(has(g.label), g.label).toBe(true)
      for (const item of g.items) if (item.k) expect(has(item.k), item.k).toBe(true)
    }
    for (const x of EXTRAS) {
      for (const k of ['role', 'note']) expect(has(`extras.${x.id}.${k}`), k).toBe(true)
    }
  })

  it('sections match the navigation labels, in page order', () => {
    expect(SECTIONS).toEqual(['experience', 'education', 'projects', 'lab', 'skills', 'credentials', 'contact'])
    for (const id of SECTIONS) expect(has(`nav.${id}`), `nav.${id}`).toBe(true)
  })

  it('shows a CV-sized body of work', () => {
    expect(PROJECTS.length).toBe(5)
    expect(CERTIFICATIONS.length).toBe(7)
    expect(SPOKEN.map((s) => s.code)).toEqual(['ar', 'en', 'de'])
  })

  it('gives every project one of the filter categories, each with a label', () => {
    for (const p of PROJECTS) expect(['web', 'hardware', 'science'], p.id).toContain(p.kind)
    expect(has('proj.filterAll')).toBe(true)
    for (const kind of new Set(PROJECTS.map((p) => p.kind))) {
      const key = `proj.filter${kind.charAt(0).toUpperCase()}${kind.slice(1)}`
      expect(has(key), key).toBe(true)
    }
  })

  it('renders an ongoing role as "start — Present", never a bare month', () => {
    const t = (k) => ({ 'ui.present': 'Present' })[k] ?? k
    expect(range('2026-07', null, 'en', t)).toBe('Jul 2026 — Present')
    expect(range('2026-04', '2026-05', 'en', t)).toBe('Apr 2026 — May 2026')
    expect(range('2026-07', '2026-07', 'en', t)).toBe('Jul 2026')
    expect(EXPERIENCE.some((job) => !job.end)).toBe(true)
  })

  it('ships a vCard that matches the contact details on the page', () => {
    const vcf = fs.readFileSync(root('public/george-ekramy.vcf'), 'utf8')
    expect(vcf.startsWith('BEGIN:VCARD')).toBe(true)
    expect(vcf.trimEnd().endsWith('END:VCARD')).toBe(true)
    expect(vcf).toContain(`FN:${PROFILE.name}`)
    expect(vcf).toContain(PROFILE.email)
    expect(vcf).toContain(`TEL;TYPE=CELL:${PROFILE.phoneHref}`)
    expect(vcf).toContain(PROFILE.linkedin)
    expect(vcf).toContain(`URL:${PROFILE.github}`)
  })

  it('ships a web manifest and structured data that match the CV', () => {
    const manifest = JSON.parse(fs.readFileSync(root('public/site.webmanifest'), 'utf8'))
    expect(manifest.start_url).toBe('/')
    expect(manifest.icons.some((i) => i.sizes === 'any')).toBe(true)
    const html = fs.readFileSync(root('index.html'), 'utf8')
    expect(html).toContain('rel="manifest"')
    const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
    expect(json.worksFor.name).toContain('ACUD')
    expect(json.sameAs).toContain(PROFILE.github)
    expect(json.knowsLanguage).toEqual(['Arabic', 'English', 'German'])
    expect(json.hasCredential).toHaveLength(CERTIFICATIONS.length)
    expect(json.hasCredential.map((c) => c.name).sort()).toEqual(CERTIFICATIONS.map((c) => c.name).sort())
  })

  it('ships social metadata that stays valid without a domain', () => {
    const html = fs.readFileSync(root('index.html'), 'utf8')
    expect(html).toContain('<meta property="og:type" content="website" />')
    expect(html).toContain('<meta property="og:site_name" content="George Ekramy" />')
    expect(html).toContain('<meta property="og:locale" content="en_GB" />')
    // Absolute URLs moved to site.config.json; tests/meta.test.js asserts canonical,
    // og:url, og:image and the sitemap all agree with it.
    expect(html).toContain('property="og:image"')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(html).toContain('rel="canonical"')
  })

  it('keeps the Netlify _headers and Vercel cache rules in sync', () => {
    const lines = fs.readFileSync(root('public/_headers'), 'utf8').split('\n')
    const netlify = new Map()
    let current = null
    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith('#')) continue
      if (!line.startsWith(' ')) {
        current = line.trim()
        continue
      }
      const [key, ...rest] = line.trim().split(':')
      if (key.trim().toLowerCase() === 'cache-control') netlify.set(current, rest.join(':').trim())
    }
    const cacheRule = (h) => h.headers.find((x) => x.key === 'Cache-Control')?.value
    const vercel = new Map(
      JSON.parse(fs.readFileSync(root('vercel.json'), 'utf8'))
        .headers.filter(cacheRule)
        .map((h) => [h.source, cacheRule(h)]),
    )
    const asVercel = (source) => (source.endsWith('/*') ? `${source.slice(0, -1)}(.*)` : source)
    expect([...netlify.keys()].map(asVercel).sort()).toEqual([...vercel.keys()].sort())
    for (const [source, value] of netlify) expect(vercel.get(asVercel(source)), source).toBe(value)
  })

  it('pins the API Python version to the one CI tests', () => {
    const pinned = fs.readFileSync(root('.python-version'), 'utf8').trim()
    const ci = fs.readFileSync(root('.github/workflows/ci.yml'), 'utf8')
    const match = ci.match(/python-version:\s*['"]?([\d.]+)['"]?/)
    expect(pinned).toMatch(/^3\.\d+$/)
    expect(match).not.toBeNull()
    expect(pinned).toBe(match[1])
  })

  it('keeps the no-JavaScript fallback pointing at every essential link', () => {
    const html = fs.readFileSync(root('index.html'), 'utf8')
    const count = (needle) => html.split(needle).length - 1
    for (const href of [PROFILE.cv, `mailto:${PROFILE.email}`, PROFILE.linkedin, PROFILE.github]) {
      expect(count(`href="${href}"`)).toBe(1)
    }
    const block = html.match(/<noscript>([\s\S]*?)<\/noscript>/)[1]
    expect(block).toContain(PROFILE.phone)
  })
})
