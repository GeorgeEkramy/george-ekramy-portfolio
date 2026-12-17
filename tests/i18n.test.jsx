import { render, screen, act, waitFor } from '@testing-library/react'
import { I18nProvider, useI18n, detectLanguage, formatMonth, createLocaleStore } from '../src/i18n.jsx'
import en from '../src/locales/en.json'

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
      <button onClick={() => setLang('fr')}>fr</button>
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

describe('locale store', () => {
  const deferred = () => {
    let resolve
    let reject
    const promise = new Promise((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }
  const key = (code) => `./locales/${code}.json`
  const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })

  it('caches a successful locale and shares one in-flight import', async () => {
    const gate = deferred()
    let calls = 0
    const store = createLocaleStore(en, { [key('de')]: () => (calls += 1, gate.promise) })
    const first = store.load('de')
    const second = store.load('de')
    const messages = { ...en, 'hero.ctaCv': 'Lebenslauf' }
    gate.resolve(messages)
    expect(await Promise.all([first, second])).toEqual([messages, messages])
    expect(calls).toBe(1)
    expect(store.cache.de).toBe(messages)
    expect(await store.load('de')).toBe(messages)
    expect(calls).toBe(1)
  })

  it('returns null on failure without caching it, so a later call retries', async () => {
    let calls = 0
    const store = createLocaleStore(en, {
      [key('fr')]: () => {
        calls += 1
        return calls === 1 ? Promise.reject(new Error('offline')) : Promise.resolve({ ...en, 'hero.ctaCv': 'Télécharger' })
      },
    })
    expect(await store.load('fr')).toBeNull()
    expect(store.cache.fr).toBeUndefined()
    expect((await store.load('fr'))['hero.ctaCv']).toBe('Télécharger')
    expect(calls).toBe(2)
    expect(await store.load('xx')).toBeNull()
  })

  it('keeps the newest language when an earlier switch resolves last', async () => {
    const ar = deferred()
    const de = deferred()
    const store = createLocaleStore(en, { [key('ar')]: () => ar.promise, [key('de')]: () => de.promise })
    render(<I18nProvider store={store}><Probe /></I18nProvider>)
    await act(async () => {
      screen.getByText('ar').click()
      screen.getByText('de').click()
    })
    await act(async () => {
      de.resolve({ ...en, 'meta.title': 'DE', 'hero.ctaCv': 'DE' })
    })
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('de'))
    expect(screen.getByTestId('title').textContent).toBe('DE')
    expect(localStorage.getItem('ge-lang')).toBe('de')

    await act(async () => {
      ar.resolve({ ...en, 'meta.title': 'AR', 'hero.ctaCv': 'AR' })
    })
    await flush()
    expect(screen.getByTestId('lang').textContent).toBe('de')
    expect(screen.getByTestId('title').textContent).toBe('DE')
    expect(document.documentElement.lang).toBe('de')
    expect(document.title).toBe('DE')
    expect(localStorage.getItem('ge-lang')).toBe('de')
  })

  it('keeps the current language when a manual switch fails, and persists nothing', async () => {
    const store = createLocaleStore(en, { [key('fr')]: () => Promise.reject(new Error('chunk missing')) })
    render(<I18nProvider store={store}><Probe /></I18nProvider>)
    await act(async () => {
      screen.getByText('fr').click()
    })
    await flush()
    expect(screen.getByTestId('lang').textContent).toBe('en')
    expect(screen.getByTestId('title').textContent).toBe(en['hero.ctaCv'])
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.title).toBe(en['meta.title'])
    expect(localStorage.getItem('ge-lang')).toBeNull()
  })

  it('falls back to truthful English when the stored language cannot load', async () => {
    localStorage.setItem('ge-lang', 'fr')
    const store = createLocaleStore(en, { [key('fr')]: () => Promise.reject(new Error('chunk missing')) })
    render(<I18nProvider store={store}><Probe /></I18nProvider>)
    await waitFor(() => expect(screen.getByTestId('lang').textContent).toBe('en'))
    expect(screen.getByTestId('title').textContent).toBe(en['hero.ctaCv'])
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.title).toBe(en['meta.title'])
    // The preference is kept so a later visit can retry once the chunk is reachable.
    expect(localStorage.getItem('ge-lang')).toBe('fr')
  })

  it('ignores a cross-tab language whose chunk cannot load', async () => {
    const store = createLocaleStore(en, { [key('fr')]: () => Promise.reject(new Error('chunk missing')) })
    render(<I18nProvider store={store}><Probe /></I18nProvider>)
    await act(async () => {
      window.dispatchEvent(new CustomEvent('ge:sync', { detail: { t: 'lang', v: 'fr' } }))
    })
    await flush()
    expect(screen.getByTestId('lang').textContent).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(document.title).toBe(en['meta.title'])
  })
})

describe('formatMonth', () => {
  it('formats and survives bad locale', () => {
    expect(formatMonth('2026-09-01', 'en')).toMatch(/Sep.*2026/)
    expect(formatMonth('2026-09', 'zz-invalid-xx-')).toBeTruthy()
  })
})
