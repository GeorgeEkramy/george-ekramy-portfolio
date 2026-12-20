import { StrictMode } from 'react'
import { render, fireEvent, act } from '@testing-library/react'
import { I18nProvider, createLocaleStore, useI18n } from '../src/i18n.jsx'
import { ContactForm, readAttempts, CONTACT_LIMIT, CONTACT_WINDOW } from '../src/components/ContactForm.jsx'
import { CopyButton } from '../src/components/ui/CopyButton.jsx'
import en from '../src/locales/en.json'
import ar from '../src/locales/ar.json'

let hrefs
let fetchMock

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  hrefs = []
  fetchMock = vi.fn(() => Promise.reject(new Error('offline'))) // no API deployed by default
  vi.stubGlobal('fetch', fetchMock)
  delete window.location
  window.location = { set href(v) { hrefs.push(v) }, get href() { return 'http://localhost/' } }
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const setup = () => render(<I18nProvider><ContactForm /></I18nProvider>)
const setupStrict = () =>
  render(
    <StrictMode>
      <I18nProvider><ContactForm /></I18nProvider>
    </StrictMode>,
  )
function ArabicSwitch() {
  const { setLang } = useI18n()
  return <button type="button" data-testid="to-ar" onClick={() => setLang('ar')}>ar</button>
}
const fill = (n, e, m) => {
  fireEvent.change(document.getElementById('contact-name'), { target: { value: n } })
  fireEvent.change(document.getElementById('contact-email'), { target: { value: e } })
  fireEvent.change(document.getElementById('contact-message'), { target: { value: m } })
}
const submit = async () => {
  await act(async () => {
    fireEvent.submit(document.querySelector('form'))
    await Promise.resolve()
  })
}
const statusText = () => document.querySelector('[role=status]').textContent
const good = ['Ada Lovelace', 'ada@example.com', 'Hello George, I would like to talk about an internship.']
const respond = (status, body = {}) => fetchMock.mockImplementation(() => Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body }))

describe('validation', () => {
  it('rejects empty, focuses the first invalid field, sets aria-invalid, sends nothing', async () => {
    setup(); await submit()
    expect(hrefs).toHaveLength(0)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(document.getElementById('contact-name').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement.id).toBe('contact-name')
    expect(statusText().length).toBeGreaterThan(0)
  })
  it.each(['a@b', 'a b@c.com', '@x.com', 'a@b.c', 'plain'])('rejects bad email %s', async (bad) => {
    setup(); fill(good[0], bad, good[2]); await submit()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-email').getAttribute('aria-invalid')).toBe('true')
  })
  it('rejects a short message and a 1-char name', async () => {
    setup(); fill('A', good[1], 'too short'); await submit()
    expect(document.getElementById('contact-name').getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById('contact-message').getAttribute('aria-invalid')).toBe('true')
  })
  it('enforces the same upper limits as the API with localised messages', async () => {
    setup(); fill('N'.repeat(81), 'a'.repeat(250) + '@example.com', 'x'.repeat(2001)); await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-name-error').textContent).toBe(en['form.err.long'].replace('{max}', '80'))
    expect(document.getElementById('contact-email-error').textContent).toBe(en['form.err.long'].replace('{max}', '254'))
    expect(document.getElementById('contact-message-error').textContent).toBe(en['form.err.long'].replace('{max}', '2000'))
  })
  it.each(['a'.repeat(65) + '@example.com', 'a@example.' + 'c'.repeat(25)])('rejects the API email shape %s', async (bad) => {
    setup(); fill(good[0], bad, good[2]); await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(document.getElementById('contact-email-error').textContent).toBe(en['form.err.email'])
  })
  it('rejects control characters and sends CRLF messages as LF', async () => {
    respond(202, { ok: true })
    setup(); fill(good[0], good[1], 'Hello George, \u0007 I would like to discuss an internship.'); await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(document.getElementById('contact-message-error').textContent).toBe(en['form.err.control'])
    fill(good[0], good[1], 'Hello George,\r\nI would like to discuss an internship.'); await submit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).message).toBe('Hello George,\nI would like to discuss an internship.')
  })
  it.each([
    ['name', 'Ada\x1c'],
    ['name', 'Ada\x0b'],
    ['name', 'Ada\x85'],
    ['name', 'Ada\ufeff'],
    ['name', 'Ada Lovelace\t'],
    ['name', 'Ada\x80 Lovelace'],
    ['email', 'ada@example.com\x85'],
    ['email', 'ada@example.com\ufeff'],
    ['email', 'a\x85b@example.com'],
    ['email', 'a\ufeffb@example.com'],
    ['email', 'ada\x80@example.com'],
    ['message', 'Hello George, I would like to discuss an internship.\x0b'],
    ['message', 'Hello George, I would like to discuss an internship.\x85'],
    ['message', 'Hello George, I would like to discuss an internship.\ufeff'],
    ['message', 'Hello George, \x85 I would like to discuss an internship.'],
  ])('rejects %s control characters before trimming: %j', async (field, value) => {
    setup()
    const values = [...good]
    values[['name', 'email', 'message'].indexOf(field)] = value
    fill(...values)
    await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById(`contact-${field}`).getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(`contact-${field}-error`).textContent).toBe(en['form.err.control'])
  })
  it('trims ordinary surrounding whitespace after the control check', async () => {
    respond(202, { ok: true })
    setup()
    fill('  Ada Lovelace  ', '\u00a0ada@example.com ', '\n  Hello George,\tI would like to discuss an internship.  \n\t')
    await submit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      message: 'Hello George,\tI would like to discuss an internship.',
      company: '',
    })
  })
  it('rejects short astral input by code point count, matching the API', async () => {
    setup(); fill('😀', good[1], '😀'.repeat(10)); await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-name-error').textContent).toBe(en['form.err.name'])
    expect(document.getElementById('contact-message-error').textContent).toBe(en['form.err.message'])
  })
  it('accepts astral names, emails and messages at the API code point limits', async () => {
    respond(202, { ok: true })
    setup(); fill('😀'.repeat(41), '😀'.repeat(33) + '@example.com', '😀'.repeat(1001)); await submit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.name).toBe('😀'.repeat(41))
    expect(body.email).toBe('😀'.repeat(33) + '@example.com')
    expect(body.message).toBe('😀'.repeat(1001))
    expect(statusText()).toBe(en['form.sent'])
  })
  it('re-translates field errors and the summary after a language switch', async () => {
    const store = createLocaleStore(en, {})
    store.cache.ar = ar
    render(<I18nProvider store={store}><ContactForm /><ArabicSwitch /></I18nProvider>)
    fill('A', good[1], 'too short'); await submit()
    expect(document.getElementById('contact-name-error').textContent).toBe(en['form.err.name'])
    expect(document.getElementById('contact-message-error').textContent).toBe(en['form.err.message'])
    expect(statusText()).toBe(en['form.err.summary'])
    await act(async () => { document.querySelector('[data-testid=to-ar]').click() })
    expect(document.getElementById('contact-name-error').textContent).toBe(ar['form.err.name'])
    expect(document.getElementById('contact-message-error').textContent).toBe(ar['form.err.message'])
    expect(statusText()).toBe(ar['form.err.summary'])
  })
  it('clears the error summary once editing fixes the last invalid field', async () => {
    setup(); await submit()
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
    fill('A', good[1], 'too short'); await submit()
    expect(statusText()).toBe(en['form.err.summary'])
    await act(async () => { fill(good[0], good[1], good[2]) })
    expect(document.querySelector('.form-status')).toBeNull()
  })
})

describe('honeypot', () => {
  it('discards silently when the hidden field is filled', async () => {
    setup(); fill(...good)
    fireEvent.change(document.getElementById('contact-company'), { target: { value: 'spam.example' } })
    await submit()
    expect(hrefs).toHaveLength(0)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(readAttempts()).toHaveLength(0)
    expect(document.querySelector('.form-status')).toBeNull()
  })
})

describe('server endpoint', () => {
  it('posts JSON to the same-origin API and reports success', async () => {
    respond(202, { ok: true })
    setup(); fill(...good); await submit()

    expect(hrefs).toHaveLength(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/contact')
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.credentials).toBe('omit')
    expect(options.referrerPolicy).toBe('same-origin')
    expect(JSON.parse(options.body)).toEqual({ name: good[0], email: good[1], message: good[2], company: '' })

    expect(statusText()).toBe(en['form.sent'])
    expect(document.querySelector('.form-status.is-warn')).toBeNull()
    expect(document.getElementById('contact-message').value).toBe('')
    expect(readAttempts()).toHaveLength(1)
  })

  it('does not send a mailto draft when the API accepted the message', async () => {
    respond(202)
    setup(); fill(...good); await submit()
    act(() => vi.advanceTimersByTime(3000))
    expect(hrefs).toHaveLength(0)
    expect(statusText()).toBe(en['form.sent'])
  })

  it('surfaces the server rate limit instead of opening a draft', async () => {
    respond(429, { ok: false, error: 'rate_limited' })
    setup(); fill(...good); await submit()
    expect(hrefs).toHaveLength(0)
    expect(statusText()).toContain(en['form.rate'])
    expect(document.querySelector('.form-status .copy-btn')).not.toBeNull()
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
  })

  it.each([503, 502, 500])('falls back to the mailto draft on %s', async (status) => {
    respond(status)
    setup(); fill(...good); await submit()
    expect(hrefs).toHaveLength(1)
    expect(hrefs[0].startsWith('mailto:georgedevv@gmail.com?subject=')).toBe(true)
  })

  it('maps a 422 response to field errors without a draft or counting an attempt', async () => {
    respond(422, { ok: false, error: 'invalid', fields: ['email'] })
    setup(); fill(...good); await submit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-email').getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById('contact-email-error').textContent).toBe(en['form.err.email'])
    expect(document.activeElement.id).toBe('contact-email')
    expect(statusText()).toBe(en['form.err.summary'])
    expect(readAttempts()).toHaveLength(0)
  })

  it('maps a 413 response to a message-too-long error without a draft', async () => {
    respond(413, { ok: false, error: 'payload_too_large' })
    setup(); fill(...good); await submit()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-message-error').textContent).toBe(en['form.err.long'].replace('{max}', '2000'))
    expect(readAttempts()).toHaveLength(0)
  })

  it('falls back when the network itself fails', async () => {
    setup(); fill(...good); await submit()
    expect(hrefs).toHaveLength(1)
  })
})

describe('StrictMode mount', () => {
  it('still delivers and clears the form after the mount effect is re-run', async () => {
    respond(202, { ok: true })
    setupStrict(); fill(...good); await submit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(statusText()).toBe(en['form.sent'])
    expect(document.getElementById('contact-name').value).toBe('')
    expect(document.getElementById('contact-message').value).toBe('')
    expect(document.querySelector('button[type=submit]').disabled).toBe(false)
    expect(readAttempts()).toHaveLength(1)
  })
  it('still reports the draft fallback after the mount effect is re-run', async () => {
    setupStrict(); fill(...good); await submit()
    expect(hrefs).toHaveLength(1)
    expect(statusText()).toBe(en['form.opening'])
    act(() => { vi.advanceTimersByTime(2000) })
    expect(statusText()).toContain('georgedevv@gmail.com')
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
    expect(document.querySelector('button[type=submit]').disabled).toBe(false)
  })
})

describe('mailto fallback', () => {
  it('builds an encoded mailto and cannot inject headers or extra recipients', async () => {
    setup(); fill('Eve&bcc=evil@x.com\r\nBcc: evil@x.com', 'e@example.com', 'Line one\nLine two & more=1&cc=evil@x.com ' + 'x'.repeat(20)); await submit()
    expect(hrefs).toHaveLength(1)
    const url = hrefs[0]
    expect(url.startsWith('mailto:georgedevv@gmail.com?subject=')).toBe(true)
    expect(url).not.toMatch(/[\r\n ]/)
    const q = url.split('?')[1]
    const parts = q.split('&'); expect(parts).toHaveLength(2) // only subject and body; user text cannot add params
    expect(parts[0].startsWith('subject=')).toBe(true); expect(parts[1].startsWith('body=')).toBe(true)
    expect(decodeURIComponent(parts[0])).toContain('Eve&bcc=evil@x.com')
    expect(url.match(/mailto:([^?]*)/)[1]).toBe('georgedevv@gmail.com')
  })
  it('shows an honest fallback with the address when no mail app took over; never claims success', async () => {
    setup(); fill(...good); await submit()
    expect(statusText()).toMatch(/./)
    act(() => { vi.advanceTimersByTime(2000) })
    const txt = statusText()
    expect(txt).toContain('georgedevv@gmail.com')
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
  })
  it('reports opened only if the page lost focus', async () => {
    setup(); fill(...good); await submit()
    act(() => { window.dispatchEvent(new Event('blur')) })
    act(() => { vi.advanceTimersByTime(2000) })
    expect(document.querySelector('.form-status.is-warn')).toBeNull()
  })
})

describe('copy', () => {
  it('names direct delivery and the draft fallback, without the old draft-only claims', () => {
    setup()
    const note = document.querySelector('.form-note').textContent
    expect(note).toBe(en['form.note'])
    expect(note).toMatch(/sends your message directly/i)
    expect(note).toMatch(/draft in your email app/i)
    expect(note).toMatch(/not stored/i)
    expect(note).not.toMatch(/nothing is sent|only (?:composes|drafts)/i)
    const send = document.querySelector('button[type=submit]').textContent
    expect(send).toBe(en['form.send'])
    expect(send).toBe('Send message')
    expect(en['form.rate']).toMatch(/messages/i)
    expect(en['form.rate']).not.toMatch(/draft/i)
    expect(en['form.rate']).toContain('10 minutes')
    expect(en['form.rate']).not.toContain('15 minutes')
  })
})

describe('attempt limit', () => {
  it('matches the API: 5 messages per 10-minute window, blocks the 6th, and ignores tampered storage', async () => {
    expect(CONTACT_LIMIT).toBe(5)
    expect(CONTACT_WINDOW).toBe(10 * 60 * 1000)
    setup()
    for (let i = 0; i < CONTACT_LIMIT; i++) { fill(...good); await submit() }
    expect(hrefs).toHaveLength(CONTACT_LIMIT)
    fill(...good); await submit(); expect(hrefs).toHaveLength(CONTACT_LIMIT)
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
    expect(statusText()).toContain(en['form.rate'])
  })
  it.each(['{"a":1}', 'not json', '["x", null, {}]', '"str"', '[1e999]', '[99999999999999]'])('tampered %s does not throw or lock', (raw) => {
    localStorage.setItem('ge-contact-attempts', raw)
    expect(() => readAttempts()).not.toThrow(); expect(readAttempts()).toHaveLength(0)
  })
  it('expires old attempts after 10 minutes', () => {
    localStorage.setItem('ge-contact-attempts', JSON.stringify([Date.now() - 11 * 60 * 1000, Date.now() - 9 * 60 * 1000]))
    expect(readAttempts()).toHaveLength(1)
  })
})

describe('copy button', () => {
  const button = () => document.querySelector('.copy-btn')
  const click = async () => {
    await act(async () => { fireEvent.click(button()) })
  }
  const setClipboard = (value) => Object.defineProperty(navigator, 'clipboard', { value, configurable: true })
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const originalExec = Object.getOwnPropertyDescriptor(document, 'execCommand')
  afterEach(() => {
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard)
    else delete navigator.clipboard
    if (originalExec) Object.defineProperty(document, 'execCommand', originalExec)
    else delete document.execCommand
  })
  const setup = () => render(<I18nProvider><CopyButton value="georgedevv@gmail.com" /></I18nProvider>)

  it('uses the async clipboard and confirms with Copied', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    setClipboard({ writeText })
    setup()
    await click()
    expect(writeText).toHaveBeenCalledWith('georgedevv@gmail.com')
    expect(button().textContent).toBe(en['contact.copied'])
    act(() => { vi.advanceTimersByTime(1800) })
    expect(button().textContent).toBe(en['contact.copy'])
  })

  it('falls back to execCommand when the async clipboard rejects', async () => {
    setClipboard({ writeText: vi.fn(() => Promise.reject(new Error('denied'))) })
    document.execCommand = vi.fn(() => true)
    setup()
    await click()
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
    expect(button().textContent).toBe(en['contact.copied'])
  })

  it('reports failure when both clipboard paths fail and cleans up the textarea', async () => {
    setClipboard({ writeText: vi.fn(() => Promise.reject(new Error('denied'))) })
    document.execCommand = vi.fn(() => false)
    setup()
    await click()
    expect(button().textContent).toBe(en['contact.copyFailed'])
    expect(button().classList.contains('is-failed')).toBe(true)
    expect(document.querySelector('textarea')).toBeNull()
    act(() => { vi.advanceTimersByTime(1800) })
    expect(button().textContent).toBe(en['contact.copy'])
    expect(button().classList.contains('is-failed')).toBe(false)
  })

  it('does not treat a missing clipboard API or a throwing execCommand as success', async () => {
    setClipboard(undefined)
    document.execCommand = vi.fn(() => { throw new Error('unsupported') })
    setup()
    await click()
    expect(button().textContent).toBe(en['contact.copyFailed'])
    expect(document.querySelector('textarea')).toBeNull()
  })
})
