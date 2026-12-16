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

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <Portfolio />
    </I18nProvider>
  </React.StrictMode>,
)

// Production only: the worker precaches the built shell so the page opens offline.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
