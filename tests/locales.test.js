import fs from 'node:fs'
import path from 'node:path'
import { LANGUAGES } from '../src/i18n.jsx'

const dir = path.resolve(__dirname, '../src/locales')
const load = (c) => JSON.parse(fs.readFileSync(path.join(dir, `${c}.json`), 'utf8'))
const en = load('en')
const vars = (s) => (s.match(/\{[a-zA-Z]+\}/g) || []).sort().join(',')

describe('locale files', () => {
  it('has exactly the 29 declared languages', () => {
    expect(LANGUAGES).toHaveLength(29)
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).sort()
    expect(files).toEqual(LANGUAGES.map((l) => l.code).sort())
  })
  it('declares unique codes and names', () => {
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length)
    expect(new Set(LANGUAGES.map((l) => l.name)).size).toBe(LANGUAGES.length)
    for (const l of LANGUAGES) {
      expect(l.name.trim().length, l.code).toBeGreaterThan(0)
      expect(['ltr', 'rtl']).toContain(l.dir)
    }
  })
  for (const { code } of LANGUAGES) {
    it(`${code}: same keys as en, none empty, placeholders preserved`, () => {
      const m = load(code)
      expect(Object.keys(m).sort()).toEqual(Object.keys(en).sort())
      for (const k of Object.keys(en)) {
        expect(typeof m[k], `${code}.${k}`).toBe('string')
        expect(m[k].trim().length, `${code}.${k} empty`).toBeGreaterThan(0)
        expect(vars(m[k]), `${code}.${k} placeholders`).toBe(vars(en[k]))
        expect(m[k], `${code}.${k} mojibake`).not.toContain('\uFFFD')
      }
    })
  }
  it('only ar, ur, he and fa are rtl', () => {
    expect(LANGUAGES.filter((l) => l.dir === 'rtl').map((l) => l.code).sort()).toEqual(['ar', 'fa', 'he', 'ur'])
  })
  it('names the A1 level the CV lists, and nothing stronger', () => {
    for (const { code } of LANGUAGES) {
      const m = load(code)
      expect(m['langs.basic'], code).toContain('A1')
      for (const k of Object.keys(m)) {
        if (k !== 'langs.basic') expect(m[k], `${code}.${k}`).not.toMatch(/\bA1\b/)
      }
    }
  })
  it('uses typographic spacing, with French non-breaking spaces', () => {
    for (const { code } of LANGUAGES) {
      const m = load(code)
      for (const k of Object.keys(m)) {
        const value = m[k]
        expect(value, `${code}.${k} space before punctuation`).not.toMatch(/ [?!;:]/)
        expect(value, `${code}.${k} double space`).not.toMatch(/\S {2,}\S/)
        if (code === 'fr') {
          const punctuation = value.match(/[?!;:]/g) || []
          const spaced = value.match(/\u00a0[?!;:]/g) || []
          expect(spaced.length, `${code}.${k} needs an nbsp before punctuation`).toBe(punctuation.length)
          expect(value, `${code}.${k} guillemets`).not.toMatch(/« | »/)
        }
      }
    }
  })
})
