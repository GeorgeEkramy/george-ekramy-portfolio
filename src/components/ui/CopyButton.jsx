import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, Copy } from 'lucide-react'
import { useI18n } from '../../i18n.jsx'

const RESET_MS = 1800

export function CopyButton({ value, className = '', ariaLabel }) {
  const { t } = useI18n()
  const [status, setStatus] = useState('idle') // idle | copied | failed
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    let copied = false
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value)
        copied = true
      } catch {
        // Permission or focus denied: try the selection-based fallback below.
      }
    }
    if (!copied) {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try {
        copied = typeof document.execCommand === 'function' && document.execCommand('copy') === true
      } catch {
        copied = false
      } finally {
        ta.remove()
      }
    }
    setStatus(copied ? 'copied' : 'failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus('idle'), RESET_MS)
  }

  const label = status === 'copied' ? t('contact.copied') : status === 'failed' ? t('contact.copyFailed') : t('contact.copy')
  const Icon = status === 'copied' ? Check : status === 'failed' ? AlertTriangle : Copy
  return (
    <button
      type="button"
      className={`copy-btn${status === 'failed' ? ' is-failed' : ''}${className ? ` ${className}` : ''}`}
      onClick={copy}
      aria-label={ariaLabel ?? `${t('contact.copy')}: ${value}`}
    >
      <Icon size={16} aria-hidden="true" />
      <span aria-live="polite">{label}</span>
    </button>
  )
}
