import { render, screen, fireEvent, act } from '@testing-library/react'
import { I18nProvider } from '../src/i18n.jsx'
import { ContactForm, readAttempts, CONTACT_LIMIT } from '../src/components/ContactForm.jsx'

let hrefs
beforeEach(() => {
  localStorage.clear(); vi.useFakeTimers(); hrefs = []
  delete window.location
  window.location = { set href(v) { hrefs.push(v) }, get href() { return 'http://localhost/' } }
})
afterEach(() => vi.useRealTimers())

const setup = () => render(<I18nProvider><ContactForm /></I18nProvider>)
const fill = (n, e, m) => {
  fireEvent.change(document.getElementById('contact-name'), { target: { value: n } })
  fireEvent.change(document.getElementById('contact-email'), { target: { value: e } })
  fireEvent.change(document.getElementById('contact-message'), { target: { value: m } })
}
const submit = () => fireEvent.submit(document.querySelector('form'))
const good = ['Ada Lovelace', 'ada@example.com', 'Hello George, I would like to talk about an internship.']

describe('validation', () => {
  it('rejects empty, focuses the first invalid field, sets aria-invalid, sends nothing', () => {
    setup(); submit()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-name').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement.id).toBe('contact-name')
    expect(document.querySelector('[role=status]').textContent.length).toBeGreaterThan(0)
  })
  it.each(['a@b', 'a b@c.com', '@x.com', 'a@b.c', 'plain'])('rejects bad email %s', (bad) => {
    setup(); fill(good[0], bad, good[2]); submit()
    expect(hrefs).toHaveLength(0)
    expect(document.getElementById('contact-email').getAttribute('aria-invalid')).toBe('true')
  })
  it('rejects a short message and a 1-char name', () => {
    setup(); fill('A', good[1], 'too short'); submit()
    expect(document.getElementById('contact-name').getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById('contact-message').getAttribute('aria-invalid')).toBe('true')
  })
})

describe('honeypot', () => {
  it('discards silently when the hidden field is filled', () => {
    setup(); fill(...good)
    fireEvent.change(document.getElementById('contact-company'), { target: { value: 'spam.example' } })
    submit()
    expect(hrefs).toHaveLength(0); expect(readAttempts()).toHaveLength(0)
    expect(document.querySelector('.form-status')).toBeNull()
  })
})

describe('mailto', () => {
  it('builds an encoded mailto and cannot inject headers or extra recipients', () => {
    setup(); fill('Eve&bcc=evil@x.com\r\nBcc: evil@x.com', 'e@example.com', 'Line one\nLine two & more=1&cc=evil@x.com ' + 'x'.repeat(20)); submit()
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
  it('shows an honest fallback with the address when no mail app took over; never claims success', () => {
    setup(); fill(...good); submit()
    expect(document.querySelector('[role=status]').textContent).toMatch(/./)
    act(() => { vi.advanceTimersByTime(2000) })
    const txt = document.querySelector('[role=status]').textContent
    expect(txt).toContain('georgedevv@gmail.com')
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
  })
  it('reports opened only if the page lost focus', () => {
    setup(); fill(...good); submit()
    act(() => { window.dispatchEvent(new Event('blur')) })
    act(() => { vi.advanceTimersByTime(2000) })
    expect(document.querySelector('.form-status.is-warn')).toBeNull()
  })
})

describe('attempt limit', () => {
  it('allows 3 drafts per window, blocks the 4th, and ignores tampered storage', () => {
    setup()
    for (let i = 0; i < CONTACT_LIMIT; i++) { fill(...good); submit() }
    expect(hrefs).toHaveLength(CONTACT_LIMIT)
    fill(...good); submit(); expect(hrefs).toHaveLength(CONTACT_LIMIT)
    expect(document.querySelector('.form-status.is-warn')).not.toBeNull()
  })
  it.each(['{"a":1}', 'not json', '["x", null, {}]', '"str"', '[1e999]', '[99999999999999]'])('tampered %s does not throw or lock', (raw) => {
    localStorage.setItem('ge-contact-attempts', raw)
    expect(() => readAttempts()).not.toThrow(); expect(readAttempts()).toHaveLength(0)
  })
  it('expires old attempts', () => {
    localStorage.setItem('ge-contact-attempts', JSON.stringify([Date.now() - 16 * 60 * 1000, Date.now() - 1000]))
    expect(readAttempts()).toHaveLength(1)
  })
})
