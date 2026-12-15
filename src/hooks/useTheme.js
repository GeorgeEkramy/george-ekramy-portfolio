import { useCallback, useEffect, useState } from 'react'
import { syncSend } from '../motion.js'
import { readStored, writeStored } from '../lib/storage.js'

export const THEME_ORDER = ['light', 'dark', 'oled']
const THEME_COLOR = { light: '#F5F5F7', dark: '#161618', oled: '#000000' }

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const stored = readStored('ge-theme')
    if (THEME_ORDER.includes(stored)) return stored
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  })
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', THEME_COLOR[theme])
  }, [theme])
  const toggle = useCallback(() => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]
    writeStored('ge-theme', next)
    setTheme(next)
    syncSend({ t: 'theme', v: next }) // other open tabs follow (BroadcastChannel, no network)
  }, [theme])
  useEffect(() => {
    const onSync = (e) => {
      if (e.detail.t === 'theme' && THEME_ORDER.includes(e.detail.v)) setTheme(e.detail.v)
    }
    window.addEventListener('ge:sync', onSync)
    return () => window.removeEventListener('ge:sync', onSync)
  }, [])
  return [theme, toggle]
}
