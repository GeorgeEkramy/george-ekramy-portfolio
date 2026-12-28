import { render, screen, fireEvent, act } from '@testing-library/react'
import { I18nProvider, createLocaleStore, useI18n } from '../src/i18n.jsx'
import ChatPanel, { answerText } from '../src/assistant/ChatPanel.jsx'
import en from '../src/locales/en.json'

const key = (code) => `./locales/${code}.json`

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en'
  vi.useFakeTimers()
  Element.prototype.scrollTo = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  delete Element.prototype.scrollTo
})

const ask = async (container, text) => {
  const input = container.querySelector('.chat-form input')
  fireEvent.change(input, { target: { value: text } })
  await act(async () => {
    fireEvent.submit(container.querySelector('.chat-form'))
  })
}

describe('assistant panel', () => {
  it('opens with a greeting, answers after the delay, and closes on Escape with focus restored', async () => {
    const { container } = render(
      <I18nProvider>
        <ChatPanel />
      </I18nProvider>,
    )
    const launcher = container.querySelector('.chat-launcher')
    expect(container.querySelector('.chat')).toBeNull()
    fireEvent.click(launcher)
    expect(container.querySelector('.chat')).not.toBeNull()
    expect(launcher.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('.chat-msg-bot').textContent).toContain(en['chat.greeting'])

    await ask(container, 'email')
    expect(container.querySelector('.chat-msg-user').textContent).toContain('email')
    expect(container.querySelector('.chat-thinking')).not.toBeNull()
    expect(container.querySelector('.chat-msg-bot').textContent).not.toContain(en['chat.thinking'])

    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(container.querySelector('.chat-thinking')).toBeNull()
    expect(container.querySelectorAll('.chat-msg-bot')).toHaveLength(2)
    expect(container.querySelector('.chat-form input').value).toBe('')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(container.querySelector('.chat')).toBeNull()
    expect(launcher.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(launcher)
  })

  it('start over clears the transcript and the draft', async () => {
    const { container } = render(
      <I18nProvider>
        <ChatPanel />
      </I18nProvider>,
    )
    fireEvent.click(container.querySelector('.chat-launcher'))
    await ask(container, 'email')
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(container.querySelectorAll('.chat-msg-bot')).toHaveLength(2)

    const input = container.querySelector('.chat-form input')
    fireEvent.change(input, { target: { value: 'unfinished draft' } })
    const clear = container.querySelector(`.chat-icon[aria-label="${en['chat.clear']}"]`)
    fireEvent.click(clear)

    expect(container.querySelectorAll('.chat-msg-bot')).toHaveLength(1)
    expect(container.querySelector('.chat-msg-bot').textContent).toContain(en['chat.greeting'])
    expect(container.querySelector('.chat-msg-user')).toBeNull()
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
  })

  it('cancels a pending answer and resets the transcript when the language changes', async () => {
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    const store = createLocaleStore(en, { [key('de')]: () => gate })

    function Harness() {
      const { setLang } = useI18n()
      return (
        <>
          <button type="button" onClick={() => setLang('de')}>
            switch-de
          </button>
          <ChatPanel />
        </>
      )
    }

    const { container } = render(
      <I18nProvider store={store}>
        <Harness />
      </I18nProvider>,
    )
    fireEvent.click(container.querySelector('.chat-launcher'))
    await ask(container, 'email')
    expect(container.querySelector('.chat-thinking')).not.toBeNull()

    fireEvent.click(screen.getByText('switch-de'))
    await act(async () => {
      release({ ...en, 'chat.greeting': 'Hallo, ich beantworte Fragen zu dieser Seite.', 'chat.open': 'Frag zu George' })
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(container.querySelector('.chat-msg-body').textContent).toBe('Hallo, ich beantworte Fragen zu dieser Seite.')
    expect(container.querySelector('.chat-thinking')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(container.querySelectorAll('.chat-msg-bot')).toHaveLength(1)
    expect(container.querySelector('.chat-msg-user')).toBeNull()
    expect(container.querySelector('.chat-msg-body').textContent).toBe('Hallo, ich beantworte Fragen zu dieser Seite.')
  })

  it('formats a copyable answer with its title, items, source and links', () => {
    expect(
      answerText({
        title: 'Title',
        body: 'Body',
        items: [{ label: 'One', detail: 'first' }, { label: 'Two' }],
        source: { label: 'CV — page 1' },
        links: [{ label: 'GitHub repository', href: 'https://example.test/repo' }],
      }),
    ).toBe('Title\nBody\n• One — first\n• Two\nCV — page 1\n\nGitHub repository: https://example.test/repo')
    expect(answerText({})).toBe('')
    expect(answerText(null)).toBe('')
  })

  it('copies a project answer with both its live and repository links', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    try {
      const { container } = render(
        <I18nProvider>
          <ChatPanel />
        </I18nProvider>,
      )
      fireEvent.click(container.querySelector('.chat-launcher'))
      await ask(container, 'plainchart')
      act(() => {
        vi.advanceTimersByTime(400)
      })
      const bot = container.querySelectorAll('.chat-msg-bot')[1]
      const copy = bot.querySelector('.copy-btn.chat-copy')
      expect(copy).not.toBeNull()
      expect(copy.getAttribute('aria-label')).toBe(en['contact.copy'])
      await act(async () => {
        fireEvent.click(copy)
      })
      expect(writeText).toHaveBeenCalledTimes(1)
      const text = writeText.mock.calls[0][0]
      expect(text).toContain('PlainChart')
      expect(text).toContain('https://plainchart-paperwork.vercel.app')
      expect(text).toContain('https://github.com/GeorgeEkramy/medical-paperwork-assistant')
      expect(text).toContain(en['proj.repo'])
      expect(copy.textContent).toBe(en['contact.copied'])
      act(() => {
        vi.advanceTimersByTime(1800)
      })
      expect(copy.textContent).toBe(en['contact.copy'])
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original)
      else delete navigator.clipboard
    }
  })

  it('shows richer starter chips and contextual follow-ups that send a new question', async () => {
    const { container } = render(
      <I18nProvider>
        <ChatPanel />
      </I18nProvider>,
    )
    fireEvent.click(container.querySelector('.chat-launcher'))
    const starters = [...container.querySelectorAll('.chat-suggest .chat-chip')]
    expect(starters.map((b) => b.textContent)).toEqual([
      en['nav.experience'],
      en['nav.projects'],
      en['chat.repos'],
      en['nav.skills'],
      en['nav.education'],
      en['nav.contact'],
      en['chat.recommend'],
    ])
    fireEvent.click(starters[2])
    expect(container.querySelector('.chat-msg-user').textContent).toContain(en['chat.repos'])
    act(() => {
      vi.advanceTimersByTime(400)
    })
    const bot = container.querySelectorAll('.chat-msg-bot')[1]
    expect(bot.textContent).toContain(en['chat.repos'])
    const followUps = [...bot.querySelectorAll('.chat-msg-follow .chat-chip')]
    expect(followUps.map((b) => b.textContent)).toEqual([en['nav.projects'], en['nav.contact']])
    fireEvent.click(followUps[0])
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(container.querySelectorAll('.chat-msg-bot')).toHaveLength(3)
    expect(container.querySelectorAll('.chat-msg-bot')[2].textContent).toContain(en['proj.title'])
  })
})
