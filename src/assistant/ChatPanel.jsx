import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { createAssistant } from './chat.js'
import { useI18n } from '../i18n.jsx'
import { CopyButton } from '../components/ui/CopyButton.jsx'

/*
 * Floating assistant. Loaded lazily (see Portfolio.jsx) so the page's first
 * paint never waits for the NLP code. It answers from the content above, keeps
 * the transcript in memory only, and makes no network request.
 */

const prefersCalm = () =>
  (typeof window !== 'undefined' &&
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.fx === '0')) ||
  false

let nextId = 1

/** The visible answer as plain text, so Copy puts the same words and links on the clipboard. */
export function answerText(result) {
  if (!result) return ''
  const lines = []
  if (result.title) lines.push(result.title)
  if (result.body) lines.push(result.body)
  for (const item of result.items || []) {
    lines.push(`• ${item.label}${item.detail ? ` — ${item.detail}` : ''}`)
  }
  if (result.source?.label) lines.push(result.source.label)
  if (result.links?.length) {
    if (lines.length) lines.push('')
    for (const link of result.links) lines.push(`${link.label}: ${link.href}`)
  }
  return lines.join('\n').trim()
}

function greetingMessage(t) {
  return { id: nextId++, role: 'bot', result: { intent: 'greeting', body: t('chat.greeting'), items: [], links: [] } }
}

function Message({ message, busy, onFollow, t }) {
  if (message.role === 'user') {
    const detected = message.detected
    return (
      <li className="chat-msg chat-msg-user">
        <p lang={detected?.tag} dir={detected?.dir}>
          {message.text}
        </p>
      </li>
    )
  }

  const { result } = message
  return (
    <li className="chat-msg chat-msg-bot">
      {result.title ? <p className="chat-msg-title">{result.title}</p> : null}
      {result.body ? (
        // A quoted CV passage stays in the language it was written in, so it is marked.
        <p className="chat-msg-body" lang={result.source ? 'en' : undefined}>
          {result.body}
        </p>
      ) : null}
      {result.items?.length ? (
        <ul className="chat-msg-list">
          {result.items.map((item, i) => (
            <li key={`${message.id}-${i}`}>
              <span>{item.label}</span>
              {item.detail ? <small>{item.detail}</small> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {result.source ? <p className="chat-msg-source">{result.source.label}</p> : null}
      {result.links?.length ? (
        <p className="chat-msg-links">
          {result.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {link.label}
            </a>
          ))}
        </p>
      ) : null}
      {result.followUps?.length ? (
        <div className="chat-msg-follow">
          {result.followUps.map((followUp) => (
            <button key={followUp.label} type="button" className="chat-chip" onClick={() => onFollow(followUp)} disabled={busy}>
              {followUp.label}
            </button>
          ))}
        </div>
      ) : null}
      {answerText(result) ? (
        <div className="chat-msg-actions">
          <CopyButton value={answerText(result)} className="chat-copy" ariaLabel={t('contact.copy')} />
        </div>
      ) : null}
    </li>
  )
}

export default function ChatPanel() {
  const { t, lang } = useI18n()
  const assistant = useMemo(() => createAssistant({ t, lang }), [t, lang])
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(() => [greetingMessage(t)])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const logRef = useRef(null)
  const inputRef = useRef(null)
  const launcherRef = useRef(null)
  const timer = useRef(0)
  const ids = useId()
  const panelId = `${ids}-panel`

  // A language change rebuilds the assistant; cancel any pending answer (its timeout closure holds
  // the old assistant and strings) and start a fresh greeting so the transcript never mixes languages.
  useEffect(() => {
    window.clearTimeout(timer.current)
    setMessages([greetingMessage(t)])
    setBusy(false)
  }, [assistant, t])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        launcherRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    inputRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    const log = logRef.current
    if (!log) return
    log.scrollTo({ top: log.scrollHeight, behavior: prefersCalm() ? 'auto' : 'smooth' })
  }, [messages, busy, open])

  function send(text, intent, query, options) {
    const clean = String(text || '').trim().slice(0, 300)
    if (!clean || busy) return
    const detected = assistant.detectLanguage(clean)
    setMessages((prev) => [...prev, { id: nextId++, role: 'user', text: clean, detected }])
    setDraft('')
    setBusy(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(
      () => {
        let result
        try {
          result = intention(assistant, query || clean, intent, options)
        } catch {
          result = { intent: 'none', body: t('chat.noMatch'), items: [], links: [] }
        }
        setMessages((prev) => [...prev, { id: nextId++, role: 'bot', result }])
        setBusy(false)
        inputRef.current?.focus()
      },
      prefersCalm() ? 0 : 320,
    )
  }

  /** A chip inside an answer carries the scope of the answer it belongs to. */
  function follow(followUp) {
    const { plan } = followUp
    send(followUp.label, plan.intent, plan.query || followUp.label, { entityId: plan.entityId, section: plan.section })
  }

  function reset() {
    window.clearTimeout(timer.current)
    setBusy(false)
    setMessages([greetingMessage(t)])
    setDraft('')
    inputRef.current?.focus()
  }

  return (
    <div className="chat-root">
      {open ? (
        <section className="chat" role="dialog" aria-labelledby={`${panelId}-title`} id={panelId}>
          <div className="chat-head">
            <div>
              <p className="chat-title" id={`${panelId}-title`}>
                {t('chat.open')}
              </p>
              <p className="chat-note">{t('chat.note')}</p>
            </div>
            <div className="chat-head-actions">
              <button type="button" className="chat-icon" onClick={reset} aria-label={t('chat.clear')} title={t('chat.clear')}>
                <RotateCcw size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="chat-icon"
                onClick={() => {
                  setOpen(false)
                  launcherRef.current?.focus()
                }}
                aria-label={t('chat.close')}
                title={t('chat.close')}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="chat-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions text" aria-busy={busy}>
            <ul>
              {messages.map((message) => (
                <Message key={message.id} message={message} busy={busy} onFollow={follow} t={t} />
              ))}
              {busy ? (
                <li className="chat-msg chat-msg-bot chat-thinking" role="status">
                  <span>{t('chat.thinking')}</span>
                  <i aria-hidden="true" />
                </li>
              ) : null}
            </ul>
          </div>

          <div className="chat-suggest">
            {assistant.suggestions.map((s) => (
              <button key={s.intent} type="button" className="chat-chip" onClick={() => send(s.label, s.intent)} disabled={busy}>
                {s.label}
              </button>
            ))}
            <button type="button" className="chat-chip" onClick={() => send(t('chat.recommend'), 'recommend', t('chat.recommend'))} disabled={busy}>
              {t('chat.recommend')}
            </button>
          </div>

          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
          >
            <label className="sr-only" htmlFor={`${panelId}-input`}>
              {t('chat.placeholder')}
            </label>
            <input
              id={`${panelId}-input`}
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('chat.placeholder')}
              autoComplete="off"
              maxLength={300}
            />
            <button type="submit" className="chat-send" aria-label={t('chat.send')} title={t('chat.send')} disabled={busy || !draft.trim()}>
              <Send size={17} aria-hidden="true" />
            </button>
          </form>
          <p className="chat-legal">{t('chat.understand')}</p>
        </section>
      ) : null}

      <button
        type="button"
        className="chat-launcher"
        ref={launcherRef}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={18} aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />}
        <span>{open ? t('chat.close') : t('chat.open')}</span>
        {open ? null : <Sparkles className="chat-launcher-spark" size={13} aria-hidden="true" />}
      </button>
    </div>
  )
}

function intention(assistant, text, intent, options) {
  const detected = assistant.detectLanguage(text)
  if (intent) return assistant.answerIntent(intent, detected, text, options)
  return assistant.answer(text)
}
