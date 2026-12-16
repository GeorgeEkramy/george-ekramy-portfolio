import { render, fireEvent, act } from '@testing-library/react'
import { I18nProvider } from '../src/i18n.jsx'
import { FitCheck } from '../src/lab/FitCheck.jsx'
import { NeuralPlayground } from '../src/lab/NeuralPlayground.jsx'
import { DriftWatch } from '../src/lab/DriftWatch.jsx'
import en from '../src/locales/en.json'

const wrap = (ui) => render(<I18nProvider>{ui}</I18nProvider>)
const button = (container, label) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === label)

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en'
  delete document.documentElement.dataset.fx
  // jsdom has no 2D context; the tools must survive that instead of throwing.
  HTMLCanvasElement.prototype.getContext = () => null
})

describe('role fit check', () => {
  it('loads a sample advert and answers with a score, linked evidence and gaps', () => {
    const { container } = wrap(<FitCheck />)
    fireEvent.click(button(container, en['lab.sample']))
    fireEvent.submit(container.querySelector('form'))
    const score = container.querySelector('.fit-score strong')
    expect(score.textContent).toMatch(/^\d+%$/)
    expect(Number.parseInt(score.textContent, 10)).toBeGreaterThan(0)
    const link = container.querySelector('.fit-list a')
    expect(link.getAttribute('href')).toMatch(/^#(home|experience|education|projects|skills|credentials)$/)
    expect(container.querySelectorAll('.fit-gaps .chip').length).toBeGreaterThan(0)
  })

  it('asks for more than a couple of words', () => {
    const { container } = wrap(<FitCheck />)
    const textarea = container.querySelector('#fit-jd')
    fireEvent.change(textarea, { target: { value: 'hire me' } })
    fireEvent.submit(container.querySelector('form'))
    expect(container.querySelector('.lab-short').textContent).toBe(en['lab.short'])
  })

  it('clears the area and the result', () => {
    const { container } = wrap(<FitCheck />)
    fireEvent.click(button(container, en['lab.sample']))
    expect(container.querySelector('#fit-jd').value.length).toBeGreaterThan(100)
    fireEvent.click(button(container, en['lab.clear']))
    expect(container.querySelector('#fit-jd').value).toBe('')
    expect(container.querySelector('.lab-result').textContent).toBe('')
  })
})

describe('neural playground', () => {
  it('renders the controls, the presets and the metrics', () => {
    const { container } = wrap(<NeuralPlayground />)
    expect(container.querySelector('canvas').className).toBe('lab-canvas')
    expect(container.querySelector('select').options.length).toBe(3)
    const labels = [...container.querySelectorAll('.lab-stats dt')].map((dt) => dt.textContent)
    expect(labels).toEqual([en['lab.nn.epoch'], en['lab.nn.loss'], en['lab.nn.acc']])
    expect(container.querySelector('.lab-sr').textContent).toMatch(/%/)
  })

  it('switches between training and paused, and resets the epoch', () => {
    const { container } = wrap(<NeuralPlayground />)
    fireEvent.click(button(container, en['lab.train']))
    expect(button(container, en['lab.pause'])).toBeTruthy()
    fireEvent.click(button(container, en['lab.pause']))
    expect(button(container, en['lab.train'])).toBeTruthy()
    fireEvent.click(button(container, en['lab.reset']))
    expect(button(container, en['lab.train'])).toBeTruthy()
  })

  it('swaps the training set when the pattern changes', () => {
    const { container } = wrap(<NeuralPlayground />)
    const select = container.querySelector('select')
    fireEvent.change(select, { target: { value: 'spiral' } })
    expect(select.value).toBe('spiral')
    expect(container.querySelector('.lab-sr').textContent).toBeTruthy()
  })

  it('trains in one batch per click in calm mode instead of animating', () => {
    document.documentElement.dataset.fx = '0'
    const { container } = wrap(<NeuralPlayground />)
    fireEvent.click(button(container, en['lab.train']))
    const [epoch, , acc] = [...container.querySelectorAll('.lab-stats dd')].map((dd) => dd.textContent)
    expect(Number(epoch)).toBe(120)
    expect(acc).toMatch(/^\d+%$/)
    // Still offering Train, because no loop is running.
    expect(button(container, en['lab.train'])).toBeTruthy()
    expect(container.querySelector('.lab-sr').getAttribute('aria-live')).toBe('polite')
  })
})

describe('drift watch', () => {
  it('injects a fault, streams forward and turns the status to out of control', async () => {
    vi.useFakeTimers()
    const { container } = wrap(<DriftWatch />)
    const status = () => container.querySelector('.lab-state').textContent
    expect(status()).toBe(en['lab.anom.normal'])
    fireEvent.click(button(container, en['lab.anom.inject']))
    await act(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(status()).toBe(en['lab.anom.alert'])
    expect(Number(container.querySelectorAll('.lab-alarm').length)).toBeGreaterThan(0)
    await act(async () => {
      vi.advanceTimersByTime(4000)
    })
    expect(status()).toBe(en['lab.anom.normal'])
    vi.useRealTimers()
  })

  it('pauses and resets back to the start of the stream', () => {
    const { container } = wrap(<DriftWatch />)
    fireEvent.click(button(container, en['lab.start']))
    expect(button(container, en['lab.pause'])).toBeTruthy()
    fireEvent.click(button(container, en['lab.reset']))
    expect(button(container, en['lab.start'])).toBeTruthy()
    expect(container.querySelector('.lab-state').textContent).toBe(en['lab.anom.normal'])
  })

  it('jumps past an injected fault when motion is off', () => {
    document.documentElement.dataset.fx = '0'
    const { container } = wrap(<DriftWatch />)
    fireEvent.click(button(container, en['lab.anom.inject']))
    // No timers: the chart lands on the window after the fault, alarm included.
    expect(container.querySelector('.lab-state').textContent).toBe(en['lab.anom.alert'])
    expect(container.querySelectorAll('.lab-alarm').length).toBeGreaterThan(0)
    expect(button(container, en['lab.start'])).toBeTruthy()
  })
})
