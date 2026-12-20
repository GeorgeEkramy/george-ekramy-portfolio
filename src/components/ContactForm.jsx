import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, Send } from 'lucide-react'
import { useI18n } from '../i18n.jsx'
import { PROFILE } from '../data.js'
import { writeStored } from '../lib/storage.js'
import { CopyButton } from './ui/CopyButton.jsx'

export const CONTACT_LIMIT = 5
export const CONTACT_LIMITS = Object.freeze({ name: 80, email: 254, message: 2000 })
export const CONTACT_WINDOW = 10 * 60 * 1000
const API_TIMEOUT = 8000
// Mirrors api/index.py so the browser rejects anything the endpoint would 422.
// Python's len() counts code points; Array.from() does the same, unlike String#length (UTF-16 units).
const charLength = (value) => Array.from(value).length
const EMAIL_BAD_RE = /[\s@]/
// Check controls before trimming: Python strip() removes \x1c-\x1f and \x85, while JS
// trim() removes \ufeff, so trimming first would let edge controls through or diverge.
const SINGLE_LINE_RE = /[\x00-\x1f\x7f-\x9f\ufeff]/
const MULTI_LINE_RE = /[\x00-\x08\x0b-\x0d\x0e-\x1f\x7f-\x9f\ufeff]/

/** Code-point equivalent of the API's `^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$`. */
function validEmailShape(value) {
  const chars = Array.from(value)
  const at = chars.indexOf('@')
  if (at < 1 || at > 64 || chars.lastIndexOf('@') !== at) return false
  if (chars.slice(0, at).some((c) => EMAIL_BAD_RE.test(c))) return false
  const domain = chars.slice(at + 1)
  if (domain.some((c) => EMAIL_BAD_RE.test(c))) return false
  const lastDot = Math.min(190, domain.length - 3)
  for (let dot = 1; dot <= lastDot; dot++) {
    if (domain[dot] !== '.') continue
    const suffix = domain.length - dot - 1
    if (suffix >= 2 && suffix <= 24) return true
  }
  return false
}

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

  useEffect(() => {
    // StrictMode runs setup, cleanup, setup in development: reset here so the remounted form
    // is not left permanently "unmounted" with submits stuck in sending.
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(timer.current)
      cleanup.current?.()
    }
  }, [])

  const update = (field, value) => {
    setForm((cur) => ({ ...cur, [field]: value }))
    if (!errors[field]) return
    const remaining = { ...errors, [field]: undefined }
    setErrors(remaining)
    if (status?.kind === 'error' && !Object.values(remaining).some(Boolean)) setStatus(null)
  }

  /**
   * One field's error descriptor, matching the API's character and length rules.
   * Store keys, not translated strings, so a language switch re-renders them.
   */
  const fieldError = (field, raw) => {
    if (field === 'name') {
      if (SINGLE_LINE_RE.test(raw)) return { key: 'form.err.control' }
      const length = charLength(raw.trim())
      if (length < 2) return { key: 'form.err.name' }
      if (length > CONTACT_LIMITS.name) return { key: 'form.err.long', vars: { max: CONTACT_LIMITS.name } }
      return null
    }
    if (field === 'email') {
      if (SINGLE_LINE_RE.test(raw)) return { key: 'form.err.control' }
      const value = raw.trim()
      const length = charLength(value)
      if (length > CONTACT_LIMITS.email) return { key: 'form.err.long', vars: { max: CONTACT_LIMITS.email } }
      if (length < 5 || !validEmailShape(value)) return { key: 'form.err.email' }
      return null
    }
    const normalized = raw.replace(/\r\n/g, '\n')
    if (MULTI_LINE_RE.test(normalized)) return { key: 'form.err.control' }
    const length = charLength(normalized.trim())
    if (length < 20) return { key: 'form.err.message' }
    if (length > CONTACT_LIMITS.message) return { key: 'form.err.long', vars: { max: CONTACT_LIMITS.message } }
    return null
  }

  /** Last resort: prefill the visitor's own mail app. We never claim it was sent from here. */
  const openDraft = (name, email, message) => {
    const subject = encodeURIComponent(t('form.subject', { name }))
    const body = encodeURIComponent(`${message}\n\n${name}\n${email}`)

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
    for (const field of ['name', 'email', 'message']) {
      const err = fieldError(field, form[field])
      if (err) next[field] = err
    }
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      setStatus({ kind: 'error' })
      document.getElementById(`contact-${first}`)?.focus()
      return
    }
    const name = form.name.trim()
    const email = form.email.trim()
    const message = form.message.replace(/\r\n/g, '\n').trim()

    const recent = readAttempts()
    if (recent.length >= CONTACT_LIMIT) {
      setStatus({ kind: 'rate' })
      return
    }
    const stamp = Date.now()
    writeStored('ge-contact-attempts', JSON.stringify([...recent, stamp]))

    setStatus({ kind: 'sending' })
    setSending(true)

    let delivered = false
    let limited = false
    let invalid = false
    let tooLarge = false
    let fields = []
    if (typeof fetch === 'function') {
      const controller = new AbortController()
      const cutoff = window.setTimeout(() => controller.abort(), API_TIMEOUT)
      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ name, email, message, company: honeypot }),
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
        } else if (response.status === 422) {
          invalid = true
          try {
            const body = await response.json()
            if (Array.isArray(body?.fields)) fields = body.fields.filter((field) => typeof field === 'string')
          } catch {
            // Keep the generic summary if the error body is missing or malformed.
          }
        } else if (response.status === 413) {
          invalid = true
          tooLarge = true
        }
      } catch {
        // Offline, blocked, timed out or no function deployed: use the mailto fallback below.
      } finally {
        window.clearTimeout(cutoff)
      }
    }

    if (!alive.current) return
    setSending(false)
    if (limited) {
      setStatus({ kind: 'rate' })
      return
    }
    if (invalid) {
      // The API rejected the payload before its throttle, so this attempt does not count.
      const attempts = readAttempts()
      const at = attempts.lastIndexOf(stamp)
      if (at >= 0) attempts.splice(at, 1)
      writeStored('ge-contact-attempts', JSON.stringify(attempts))
      const serverErrors = {}
      if (tooLarge) serverErrors.message = { key: 'form.err.long', vars: { max: CONTACT_LIMITS.message } }
      for (const field of fields) {
        if (!['name', 'email', 'message'].includes(field)) continue
        serverErrors[field] =
          fieldError(field, { name, email, message }[field]) ??
          { name: { key: 'form.err.name' }, email: { key: 'form.err.email' }, message: { key: 'form.err.message' } }[field]
      }
      setErrors(serverErrors)
      setStatus({ kind: 'error' })
      const firstBad = Object.keys(serverErrors)[0]
      if (firstBad) document.getElementById(`contact-${firstBad}`)?.focus()
      return
    }
    if (!delivered) openDraft(name, email, message)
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
          {t(errors[id].key, errors[id].vars)}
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
