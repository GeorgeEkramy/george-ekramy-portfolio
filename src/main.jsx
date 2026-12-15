import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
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
