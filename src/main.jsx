import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/instrument-serif/latin-ext-400-italic.css'
import './index.css'
import { I18nProvider } from './i18n.jsx'
import Portfolio from './Portfolio.jsx'
import { installOfflineDownloads } from './offline-downloads.js'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <Portfolio />
    </I18nProvider>
  </React.StrictMode>,
)

// Production only: the worker precaches the built shell so the page opens offline,
// and offline download clicks are served from that cache because Chrome's download
// manager does not route <a download> through the worker.
if (import.meta.env.PROD) installOfflineDownloads()
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // English is bundled; any other active locale is a lazy chunk that may have loaded
        // before the worker took control, so warm it into the offline cache explicitly.
        const code = document.documentElement.lang
        if (code && code !== 'en') registration.active?.postMessage({ type: 'cache-locale', code })
      })
      .catch(() => {})
  })
}
