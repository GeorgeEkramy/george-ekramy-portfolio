import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, Send } from 'lucide-react'
import { useI18n } from '../i18n.jsx'
import { PROFILE } from '../data.js'
import { readStored, writeStored } from '../lib/storage.js'
import { CopyButton } from './ui/CopyButton.jsx'

export const CONTACT_LIMIT = 3
const CONTACT_WINDOW = 15 * 60 * 1000
const API_TIMEOUT = 8000

export function readAttempts() {
  try {
    const raw = JSON.parse(window.localStorage.getItem('ge-contact-attempts') || '[]')
    if (!Array.isArray(raw)) return []
    const now = Date.now()
    // finite timestamps only; a stamp from the future (tampered or clock change) would otherwise count forever
    return raw.filter((stamp) => Number.isFinite(stamp) && now - stamp < CONTACT_WINDOW && now - stamp > -60000)
  } catch {
    return []
  }
}

/**
 * Posts to the same-origin FastAPI endpoint first. The endpoint validates and rate-limits
 * server side, so the browser is not the only guard. When it is unavailable (static preview,
 * no provider configured, offline) the form falls back to the local mailto draft, which is
 * still the only path that needs no credentials at all.
 */
export function ContactForm() {
  const { t } = useI18n()
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [honeypot, setHoneypot] = useState('')
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState(null) // error | rate | sending | sent | opening | opened | fallback
  const timer = useRef(0)
  const cleanup = useRef(null)
  const alive = useRef(true)

  useEffect(
    () => () => {
      alive.current = false
      window.clearTimeout(timer.current)
      cleanup.current?.()
    },
    [],
  )

  const update = (field, value) => {
    setForm((cur) => ({ ...cur, [field]: value }))
    if (errors[field]) setErrors((cur) => ({ ...cur, [field]: undefined }))
  }

  /** Last resort: prefill the visitor's own mail app. We never claim it was sent from here. */
  const openDraft = (name) => {
    const subject = encodeURIComponent(t('form.subject', { name }))
    const body = encodeURIComponent(`${form.message.trim()}\n\n${name}\n${form.email.trim()}`)

    // Detect whether a mail app took over (the page loses focus or is hidden shortly after).
    let handled = false
    const mark = () => {
      handled = true
    }
    cleanup.current?.()
    window.addEventListener('blur', mark)
    window.addEventListener('pagehide', mark)
    document.addEventListener('visibilitychange', mark)
    cleanup.current = () => {
      window.removeEventListener('blur', mark)
      window.removeEventListener('pagehide', mark)
      document.removeEventListener('visibilitychange', mark)
    }
    setStatus({ kind: 'opening' })
    window.location.href = `mailto:${PROFILE.email}?subject=${subject}&body=${body}`
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      cleanup.current?.()
      if (alive.current) setStatus({ kind: handled ? 'opened' : 'fallback' })
    }, 1800)
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (sending) return
    if (honeypot.trim()) return // bots: discard silently, nothing leaves the page

    const next = {}
    if (form.name.trim().length < 2) next.name = t('form.err.name')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = t('form.err.email')
    if (form.message.trim().length < 20) next.message = t('form.err.message')
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      setStatus({ kind: 'error' })
      document.getElementById(`contact-${first}`)?.focus()
      return
    }

    const recent = readAttempts()
    if (recent.length >= CONTACT_LIMIT) {
      setStatus({ kind: 'rate' })
      return
    }
    writeStored('ge-contact-attempts', JSON.stringify([...recent, Date.now()]))

    const name = form.name.trim()
    setStatus({ kind: 'sending' })
    setSending(true)

    let delivered = false
    let limited = false
    if (typeof fetch === 'function') {
      const controller = new AbortController()
      const cutoff = window.setTimeout(() => controller.abort(), API_TIMEOUT)
      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ name, email: form.email.trim(), message: form.message.trim(), company: honeypot }),
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'same-origin',
        })
        if (response.ok) {
          delivered = true
          if (alive.current) {
            setStatus({ kind: 'sent' })
            setForm({ name: '', email: '', message: '' })
          }
        } else if (response.status === 429) {
          limited = true
        }
      } catch {
        // Offline, blocked, timed out or no function deployed: use the mailto fallback below.
      } finally {
        window.clearTimeout(cutoff)
      }
    }

    if (!alive.current) return
    setSending(false)
    if (limited) setStatus({ kind: 'rate' })
    else if (!delivered) openDraft(name)
  }

  const field = (id, label, extra) => (
    <div className="form-row">
      <label htmlFor={`contact-${id}`} className="field-label">
        {label}
        {id === 'message' ? <span className="field-hint">{t('form.min')}</span> : null}
      </label>
      {extra}
      {errors[id] ? (
        <p id={`contact-${id}-error`} className="field-error">
          {errors[id]}
        </p>
      ) : null}
    </div>
  )

  const common = (id) => ({
    id: `contact-${id}`,
    name: id,
    className: 'field',
    value: form[id],
    onChange: (e) => update(id, e.target.value),
    required: true,
    'aria-invalid': errors[id] ? 'true' : undefined,
    'aria-describedby': errors[id] ? `contact-${id}-error` : undefined,
  })

  return (
    <form className="contact-form" onSubmit={onSubmit} noValidate aria-busy={sending}>
      <h3 className="mini-title">{t('form.title')}</h3>
      <p className="form-note">{t('form.note')}</p>
      <div className="hp" aria-hidden="true">
        <label htmlFor="contact-company">{t('form.honeypot')}</label>
        <input id="contact-company" name="company" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>
      <div className="form-grid">
        {field('name', t('form.name'), <input {...common('name')} autoComplete="name" dir="auto" />)}
        {field('email', t('form.email'), <input {...common('email')} type="email" inputMode="email" autoComplete="email" dir="ltr" />)}
      </div>
      {field('message', t('form.message'), <textarea {...common('message')} rows={5} placeholder={t('form.placeholder')} dir="auto" />)}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={sending}>
          <Send size={18} className="flip" aria-hidden="true" />
          {t('form.send')}
        </button>
      </div>
      <div role="status" aria-live="polite" className="form-status-wrap">
        {status ? (
          <div className={`form-status ${status.kind === 'error' || status.kind === 'rate' || status.kind === 'fallback' ? 'is-warn' : ''}`}>
            {status.kind === 'error' ? <AlertTriangle size={18} aria-hidden="true" /> : null}
            {status.kind === 'sent' ? <Check size={18} aria-hidden="true" /> : null}
            <p>
              {status.kind === 'error' && t('form.err.summary')}
              {status.kind === 'rate' && t('form.rate')}
              {status.kind === 'sending' && t('form.sending')}
              {status.kind === 'sent' && t('form.sent')}
              {status.kind === 'opening' && t('form.opening')}
              {status.kind === 'opened' && t('form.opened')}
              {status.kind === 'fallback' && t('form.fallback', { email: PROFILE.email })}
            </p>
            {status.kind === 'fallback' || status.kind === 'rate' ? <CopyButton value={PROFILE.email} /> : null}
          </div>
        ) : null}
      </div>
    </form>
  )
}
