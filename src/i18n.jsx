import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import en from './locales/en.json'
import { syncSend } from './motion.js'

/*
 * Lightweight i18n. One JSON file per language in src/locales/.
 * English is bundled (fallback); every other language is a lazy chunk.
 * Use `const { t } = useI18n()` and call t('key') for every visible sentence.
 */

export const LANGUAGES = [
  { code: 'en', name: 'English', dir: 'ltr' },
  { code: 'zh', name: '中文', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', dir: 'ltr' },
  { code: 'es', name: 'Español', dir: 'ltr' },
  { code: 'fr', name: 'Français', dir: 'ltr' },
  { code: 'ar', name: 'العربية', dir: 'rtl' },
  { code: 'bn', name: 'বাংলা', dir: 'ltr' },
  { code: 'pt', name: 'Português', dir: 'ltr' },
  { code: 'ru', name: 'Русский', dir: 'ltr' },
  { code: 'ur', name: 'اردو', dir: 'rtl' },
  { code: 'id', name: 'Bahasa Indonesia', dir: 'ltr' },
  { code: 'de', name: 'Deutsch', dir: 'ltr' },
  { code: 'el', name: 'Ελληνικά', dir: 'ltr' },
  { code: 'ja', name: '日本語', dir: 'ltr' },
  { code: 'tr', name: 'Türkçe', dir: 'ltr' },
  { code: 'vi', name: 'Tiếng Việt', dir: 'ltr' },
  { code: 'ko', name: '한국어', dir: 'ltr' },
  { code: 'it', name: 'Italiano', dir: 'ltr' },
  { code: 'ta', name: 'தமிழ்', dir: 'ltr' },
  { code: 'te', name: 'తెలుగు', dir: 'ltr' },
  { code: 'pl', name: 'Polski', dir: 'ltr' },
  { code: 'nl', name: 'Nederlands', dir: 'ltr' },
  { code: 'sv', name: 'Svenska', dir: 'ltr' },
  { code: 'da', name: 'Dansk', dir: 'ltr' },
  { code: 'cs', name: 'Čeština', dir: 'ltr' },
  { code: 'ro', name: 'Română', dir: 'ltr' },
  { code: 'uk', name: 'Українська', dir: 'ltr' },
  { code: 'he', name: 'עברית', dir: 'rtl' },
  { code: 'fa', name: 'فارسی', dir: 'rtl' },
]

const CODES = LANGUAGES.map((l) => l.code)
const STORAGE_KEY = 'ge-lang'
const loaders = import.meta.glob(['./locales/*.json', '!./locales/en.json'], { import: 'default' })

function readStored() {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return CODES.includes(v) ? v : null
  } catch {
    return null
  }
}

/** Pick the best supported language from the browser's preference list. */
export function detectLanguage() {
  const stored = readStored()
  if (stored) return stored
  const prefs = (typeof navigator !== 'undefined' && (navigator.languages?.length ? navigator.languages : [navigator.language])) || []
  for (const raw of prefs) {
    if (!raw) continue
    const base = String(raw).toLowerCase().split('-')[0]
    const mapped = base === 'iw' ? 'he' : base === 'in' ? 'id' : base === 'nb' || base === 'nn' ? 'no' : base
    if (CODES.includes(mapped)) return mapped
  }
  return 'en'
}

const I18nContext = createContext(null)
const cache = { en }

async function loadMessages(code) {
  if (cache[code]) return cache[code]
  const loader = loaders[`./locales/${code}.json`]
  if (!loader) return en
  try {
    cache[code] = await loader()
    return cache[code]
  } catch {
    return en // not cached, so a later attempt can retry (e.g. a flaky network)
  }
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectLanguage)
  const [messages, setMessages] = useState(cache[lang] || en)

  useEffect(() => {
    let alive = true
    loadMessages(lang).then((m) => alive && setMessages(m))
    return () => {
      alive = false
    }
  }, [lang])

  const meta = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]

  useLayoutEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = meta.dir
    document.title = messages['meta.title'] || en['meta.title']
    const d = document.querySelector('meta[name="description"]')
    if (d) d.setAttribute('content', messages['meta.description'] || en['meta.description'])
  }, [lang, meta.dir, messages])

  const setLang = useCallback((code) => {
    if (!CODES.includes(code)) return
    try {
      localStorage.setItem(STORAGE_KEY, code)
    } catch {
      /* storage blocked: the choice still applies for this visit */
    }
    loadMessages(code).then(() => setLangState(code))
    syncSend({ t: 'lang', v: code }) // other open tabs follow (BroadcastChannel, no network)
  }, [])

  useEffect(() => {
    const onSync = (e) => {
      if (e.detail.t === 'lang' && CODES.includes(e.detail.v)) loadMessages(e.detail.v).then(() => setLangState(e.detail.v))
    }
    window.addEventListener('ge:sync', onSync)
    return () => window.removeEventListener('ge:sync', onSync)
  }, [])

  const t = useCallback(
    (key, vars) => {
      let s = messages[key] ?? en[key] ?? key
      if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(vars[k])
      return s
    },
    [messages],
  )

  const value = useMemo(() => ({ t, lang, setLang, dir: meta.dir }), [t, lang, setLang, meta.dir])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  return useContext(I18nContext)
}

/** Month + year in the active language, e.g. "Jul 2026" / "2026年7月". */
const monthFormats = new Map()
const displayNames = new Map()

function monthFormat(lang) {
  if (!monthFormats.has(lang)) {
    try {
      monthFormats.set(lang, new Intl.DateTimeFormat(`${lang}-u-ca-gregory`, { month: 'short', year: 'numeric', timeZone: 'UTC' }))
    } catch {
      monthFormats.set(lang, null)
    }
  }
  return monthFormats.get(lang)
}

export function formatMonth(iso, lang) {
  const [y, m] = iso.split('-').map(Number)
  const f = monthFormat(lang)
  try {
    return f ? f.format(Date.UTC(y, m - 1, 1)) : iso
  } catch {
    return iso
  }
}

function displayName(lang) {
  if (!displayNames.has(lang)) {
    try {
      displayNames.set(lang, new Intl.DisplayNames([lang], { type: 'language' }))
    } catch {
      displayNames.set(lang, null)
    }
  }
  return displayNames.get(lang)
}

export function languageName(code, lang) {
  const d = displayName(lang)
  try {
    return d ? d.of(code) : code
  } catch {
    return code
  }
}
