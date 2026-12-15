import { render, screen, act, waitFor } from '@testing-library/react'
import { I18nProvider, useI18n, detectLanguage, formatMonth } from '../src/i18n.jsx'

function Probe() {
  const { t, lang, setLang, dir } = useI18n()
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="dir">{dir}</span>
      <span data-testid="title">{t('hero.ctaCv')}</span>
      <span data-testid="missing">{t('no.such.key')}</span>
      <span data-testid="vars">{t('form.fallback', { email: 'a@b.c' })}</span>
      <button onClick={() => setLang('ar')}>ar</button>
      <button onClick={() => setLang('xx')}>bad</button>
      <button onClick={() => setLang('de')}>de</button>
    </div>
  )
}
const setNav = (langs) => Object.defineProperty(navigator, 'languages', { value: langs, configurable: true })

beforeEach(() => { localStorage.clear(); setNav(['en-US']); document.documentElement.lang = ''; document.documentElement.dir = '' })

describe('detectLanguage', () => {
  it('maps browser preferences by base language, in order', () => {
    setNav(['xx-YY', 'de-AT', 'fr']); expect(detectLanguage()).toBe('de')
    setNav(['pt-BR']); expect(detectLanguage()).toBe('pt')
    setNav(['el-GR']); expect(detectLanguage()).toBe('el')
    setNav(['in']); expect(detectLanguage()).toBe('id')
    setNav(['zh-Hant-TW']); expect(detectLanguage()).toBe('zh')
  })
  it('falls back to English for unsupported or empty lists', () => {
    setNav(['sw']); expect(detectLanguage()).toBe('en')
    setNav([]); expect(detectLanguage()).toBe('en')
  })
  it('stored choice wins over the browser, tampered values are ignored', () => {
    setNav(['fr']); localStorage.setItem('ge-lang', 'ja'); expect(detectLanguage()).toBe('ja')
    localStorage.setItem('ge-lang', '<script>alert(1)</script>'); expect(detectLanguage()).toBe('fr')
    localStorage.setItem('ge-lang', '__proto__'); expect(detectLanguage()).toBe('fr')
  })
  it('survives blocked storage', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    setNav(['es']); expect(detectLanguage()).toBe('es'); spy.mockRestore()
  })
})

describe('I18nProvider / t()', () => {
  it('returns the key for unknown keys and substitutes variables', () => {
    render(<I18nProvider><Probe /></I18nProvider>)
    expect(screen.getByTestId('missing').textContent).toBe('no.such.key')
    expect(screen.getByTestId('vars').textContent).toContain('a@b.c')
    expect(screen.getByTestId('vars').textContent).not.toContain('{email}')
  })
  it('switching to Arabic flips dir, lang, persists, and loads the strings', async () => {
    render(<I18nProvider><Probe /></I18nProvider>)
    await act(async () => { screen.getByText('ar').click() })
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('ar'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(localStorage.getItem('ge-lang')).toBe('ar')
    await waitFor(() => expect(screen.getByTestId('title').textContent).not.toBe('Download CV'))
    await act(async () => { screen.getByText('de').click() })
    await waitFor(() => expect(document.documentElement.dir).toBe('ltr'))
  })
  it('ignores unsupported codes', async () => {
    render(<I18nProvider><Probe /></I18nProvider>)
    await act(async () => { screen.getByText('bad').click() })
    expect(screen.getByTestId('lang').textContent).toBe('en')
    expect(localStorage.getItem('ge-lang')).toBeNull()
  })
  it('follows a cross-tab sync event, and rejects junk', async () => {
    render(<I18nProvider><Probe /></I18nProvider>)
    await act(async () => { window.dispatchEvent(new CustomEvent('ge:sync', { detail: { t: 'lang', v: 'ja' } })) })
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('ja'))
    await act(async () => { window.dispatchEvent(new CustomEvent('ge:sync', { detail: { t: 'lang', v: '<img>' } })) })
    expect(screen.getByTestId('lang').textContent).toBe('ja')
  })
})

describe('formatMonth', () => {
  it('formats and survives bad locale', () => {
    expect(formatMonth('2026-09-01', 'en')).toMatch(/Sep.*2026/)
    expect(formatMonth('2026-09', 'zz-invalid-xx-')).toBeTruthy()
  })
})
