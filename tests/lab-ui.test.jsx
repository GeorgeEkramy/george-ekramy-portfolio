import { render, fireEvent, act, waitFor } from '@testing-library/react'
import { I18nProvider, useI18n } from '../src/i18n.jsx'
import { FitCheck } from '../src/lab/FitCheck.jsx'
import { ClassifierSandbox } from '../src/lab/ClassifierSandbox.jsx'
import { CartPole } from '../src/lab/CartPole.jsx'
import { NeuralPlayground } from '../src/lab/NeuralPlayground.jsx'
import { DriftWatch } from '../src/lab/DriftWatch.jsx'
import { Lab } from '../src/components/Lab.jsx'
import { accuracy, loss, makeNet, presetPoints, trainStep } from '../src/lab/neural.js'
import { setMotionOff } from '../src/motion.js'
import en from '../src/locales/en.json'
import ar from '../src/locales/ar.json'

const wrap = (ui) => render(<I18nProvider>{ui}</I18nProvider>)
const button = (container, label) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === label)

function ToArabic() {
  const { setLang } = useI18n()
  return <button type="button" onClick={() => setLang('ar')}>to-ar</button>
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en'
  document.documentElement.dir = 'ltr'
  setMotionOff(false)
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

  it('recomputes a checked result in the new language without losing the description', async () => {
    const { container } = wrap(
      <>
        <FitCheck />
        <ToArabic />
      </>,
    )
    fireEvent.click(button(container, en['lab.sample']))
    fireEvent.submit(container.querySelector('form'))
    expect(container.querySelector('.fit-score strong').textContent).toBe('55%')
    expect(container.querySelector('.fit-list a').textContent).toBe('AI & machine learning')

    await act(async () => {
      fireEvent.click(button(container, 'to-ar'))
    })
    await waitFor(() => expect(container.querySelector('.fit-score strong').textContent).toBe('30%'))
    expect(container.querySelector('#fit-jd').value.length).toBeGreaterThan(100)
    expect(container.querySelector('.fit-list a').textContent).toBe(ar['skills.ai'])
    const gaps = [...container.querySelectorAll('.fit-gaps .chip')].map((chip) => chip.textContent)
    expect(gaps).toContain('engineering')
    expect(gaps).not.toContain('vision')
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

  it('stops a running training loop when Reduce motion is switched on', () => {
    const { container } = wrap(<NeuralPlayground />)
    fireEvent.click(button(container, en['lab.train']))
    expect(button(container, en['lab.pause'])).toBeTruthy()
    act(() => setMotionOff(true))
    expect(button(container, en['lab.train'])).toBeTruthy()
  })

  const shownStats = (container) => [...container.querySelectorAll('.lab-stats dd')].map((dd) => dd.textContent)
  const trainedXor = (steps) => {
    const net = makeNet({ seed: 7 })
    const pts = presetPoints('xor')
    for (let i = 0; i < steps; i++) trainStep(net, pts, 0.5)
    return { net, pts }
  }
  const expectMeasured = (container, steps) => {
    const { net, pts } = trainedXor(steps)
    expect(shownStats(container)).toEqual([
      String(steps),
      loss(net, pts).toFixed(3),
      `${Math.round(accuracy(net, pts) * 100)}%`,
    ])
    expect(container.querySelector('.lab-sr').textContent).toContain(
      `accuracy ${Math.round(accuracy(net, pts) * 100)}%`,
    )
  }
  const stubFrames = () => {
    const frames = []
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb)
      return frames.length
    })
    const caf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    return { frames, restore: () => { raf.mockRestore(); caf.mockRestore() } }
  }

  it('shows the measured untrained loss and accuracy at first paint', () => {
    const { container } = wrap(<NeuralPlayground />)
    expectMeasured(container, 0)
  })

  it('flushes the measured stats when pausing between the 120 ms flushes', () => {
    const { frames, restore } = stubFrames()
    try {
      const { container } = wrap(<NeuralPlayground />)
      fireEvent.click(button(container, en['lab.train']))
      expect(frames).toHaveLength(1)
      act(() => { frames.shift()(16) })
      act(() => { frames.shift()(32) })
      fireEvent.click(button(container, en['lab.pause']))
      expect(button(container, en['lab.train'])).toBeTruthy()
      expectMeasured(container, 6)
    } finally {
      restore()
    }
  })

  it('flushes the measured stats when calm mode stops a running loop', () => {
    const { frames, restore } = stubFrames()
    try {
      const { container } = wrap(<NeuralPlayground />)
      fireEvent.click(button(container, en['lab.train']))
      act(() => { frames.shift()(16) })
      act(() => setMotionOff(true))
      expect(button(container, en['lab.train'])).toBeTruthy()
      expectMeasured(container, 3)
    } finally {
      restore()
    }
  })

  it('labels the point-class control and makes the canvas focusable and described', () => {
    const { container } = wrap(<NeuralPlayground />)
    const canvas = container.querySelector('canvas')
    expect(canvas.getAttribute('role')).toBe('application')
    expect(canvas.getAttribute('tabindex')).toBe('0')
    expect(canvas.getAttribute('aria-label')).toBe(en['lab.nn.canvas'])
    expect(canvas.getAttribute('aria-describedby')).toBe('nn-hint')
    expect(canvas.hasAttribute('aria-hidden')).toBe(false)
    expect(container.querySelector('#nn-hint').textContent).toBe(en['lab.nn.hint'])

    const group = container.querySelector('.lab-class')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe('nn-class-label')
    expect(container.querySelector('#nn-class-label').textContent).toBe(en['lab.nn.pointClass'])
    const a = button(container, en['lab.nn.classA'])
    const b = button(container, en['lab.nn.classB'])
    expect(a.getAttribute('aria-pressed')).toBe('true')
    expect(b.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(b)
    expect(a.getAttribute('aria-pressed')).toBe('false')
    expect(b.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(a)
    expect(a.getAttribute('aria-pressed')).toBe('true')
    expect(b.getAttribute('aria-pressed')).toBe('false')
  })

  it('places points with the keyboard using the selected class and Shift for the other', () => {
    const { container } = wrap(<NeuralPlayground />)
    const canvas = container.querySelector('canvas')
    const summary = () => container.querySelector('.lab-sr').textContent
    canvas.focus()
    expect(document.activeElement).toBe(canvas)
    fireEvent.keyDown(canvas, { key: 'ArrowRight' })
    fireEvent.keyDown(canvas, { key: 'ArrowUp' })
    fireEvent.keyDown(canvas, { key: 'Enter' })
    expect(summary()).toContain('21 class A points, 20 class B points')
    fireEvent.keyDown(canvas, { key: 'Enter', shiftKey: true })
    expect(summary()).toContain('21 class A points, 21 class B points')
    fireEvent.click(button(container, en['lab.nn.classB']))
    fireEvent.keyDown(canvas, { key: ' ' })
    expect(summary()).toContain('21 class A points, 22 class B points')
    // Holding Enter must not flood the canvas with points.
    fireEvent.keyDown(canvas, { key: 'Enter', repeat: true })
    expect(summary()).toContain('21 class A points, 22 class B points')
  })

  it('places the selected class on tap or click and the other class with Shift', () => {
    const { container } = wrap(<NeuralPlayground />)
    const canvas = container.querySelector('canvas')
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 300,
      height: 300,
      right: 300,
      bottom: 300,
      x: 0,
      y: 0,
      toJSON() {},
    })
    const summary = () => container.querySelector('.lab-sr').textContent
    fireEvent.click(canvas, { clientX: 150, clientY: 150 })
    expect(summary()).toContain('21 class A points, 20 class B points')
    fireEvent.click(button(container, en['lab.nn.classB']))
    fireEvent.click(canvas, { clientX: 75, clientY: 75 })
    expect(summary()).toContain('21 class A points, 21 class B points')
    fireEvent.click(canvas, { clientX: 225, clientY: 225, shiftKey: true })
    expect(summary()).toContain('22 class A points, 21 class B points')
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

  it('jumps to the last sample when Start is pressed in calm mode', () => {
    document.documentElement.dataset.fx = '0'
    const { container } = wrap(<DriftWatch />)
    fireEvent.click(button(container, en['lab.start']))
    expect(container.querySelector('.lab-svg').getAttribute('aria-label')).toContain('240 samples')
    expect(button(container, en['lab.start']).disabled).toBe(true)
  })

  it('stops a running stream when Reduce motion is switched on', async () => {
    vi.useFakeTimers()
    try {
      const { container } = wrap(<DriftWatch />)
      fireEvent.click(button(container, en['lab.start']))
      expect(button(container, en['lab.pause'])).toBeTruthy()
      await act(async () => {
        vi.advanceTimersByTime(240)
      })
      const label = () => container.querySelector('.lab-svg').getAttribute('aria-label')
      const before = label()
      act(() => setMotionOff(true))
      expect(button(container, en['lab.start'])).toBeTruthy()
      await act(async () => {
        vi.advanceTimersByTime(1200)
      })
      expect(label()).toBe(before)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('classifier sandbox', () => {
  const risk = (container) => container.querySelector('.ml-risk strong').textContent

  it('shows a probability, three contributions and the held-out score', () => {
    const { container } = wrap(<ClassifierSandbox />)
    expect(container.querySelector('.lab-tool-title').textContent).toBe(en['lab.ml.title'])
    expect(container.querySelectorAll('input[type="range"]')).toHaveLength(4)
    expect(risk(container)).toMatch(/^\d+%$/)
    const parts = [...container.querySelectorAll('.ml-contrib li')]
    expect(parts).toHaveLength(3)
    for (const part of parts) expect(part.textContent).toMatch(/[+−]\d+\.\d\d/)
    // The metrics sentence carries real numbers, not placeholders.
    const hint = [...container.querySelectorAll('.lab-hint')][0].textContent
    expect(hint).not.toContain('{')
    expect(hint).toMatch(/480/)
    expect(hint).toMatch(/120/)
  })

  it('moves the probability when a reading moves', () => {
    const { container } = wrap(<ClassifierSandbox />)
    const temp = container.querySelector('#ml-temp')
    const before = Number.parseInt(risk(container), 10)
    fireEvent.change(temp, { target: { value: '104' } })
    expect(Number.parseInt(risk(container), 10)).toBeGreaterThan(before)
    expect(container.querySelector('.lab-state').textContent).toBe(en['lab.ml.alert'])
  })

  it('lets the threshold decide when the state turns to alert', () => {
    const { container } = wrap(<ClassifierSandbox />)
    expect(container.querySelector('.lab-state').textContent).toBe(en['lab.ml.calm'])
    const threshold = container.querySelector('#ml-threshold')
    fireEvent.change(threshold, { target: { value: '0.1' } })
    expect(container.querySelector('.lab-state').textContent).toBe(en['lab.ml.alert'])
    expect(threshold.getAttribute('aria-valuetext')).toBe('0.10')
  })
})

describe('cart-pole demo', () => {
  const stat = (container, label) => {
    const row = [...container.querySelectorAll('.lab-stats div')].find(
      (d) => d.querySelector('dt').textContent === label,
    )
    return row.querySelector('dd').textContent
  }

  it('trains in the tab and reports the numbers it measured', () => {
    const { container } = wrap(<CartPole />)
    expect(container.querySelector('.lab-tool-title').textContent).toBe(en['lab.rl.title'])
    expect(stat(container, en['lab.rl.episodes'])).toBe('0')
    fireEvent.click(button(container, en['lab.rl.train']))
    expect(stat(container, en['lab.rl.episodes'])).toBe('300')
    expect(stat(container, en['lab.rl.best'])).toBe('400')
    expect(stat(container, en['lab.rl.epsilon'])).toBe('0.22')
  })

  it('plays the greedy policy out instantly in calm mode', () => {
    document.documentElement.dataset.fx = '0'
    const { container } = wrap(<CartPole />)
    fireEvent.click(button(container, en['lab.rl.train']))
    fireEvent.click(button(container, en['lab.rl.run']))
    expect(stat(container, en['lab.rl.last'])).toBe('400')
    const summary = container.querySelector('[role=status]').textContent
    expect(summary).toContain('metres')
    expect(summary).not.toContain('{')
  })

  it('lets the visitor start over', () => {
    const { container } = wrap(<CartPole />)
    fireEvent.click(button(container, en['lab.rl.train']))
    fireEvent.click(button(container, en['lab.reset']))
    expect(stat(container, en['lab.rl.episodes'])).toBe('0')
    expect(stat(container, en['lab.rl.best'])).toBe('–')
    expect(button(container, en['lab.reset']).disabled).toBe(true)
  })

  it('stops an animated run when Reduce motion is switched on', () => {
    const { container } = wrap(<CartPole />)
    fireEvent.click(button(container, en['lab.rl.train']))
    fireEvent.click(button(container, en['lab.rl.run']))
    expect(button(container, en['lab.pause'])).toBeTruthy()
    act(() => setMotionOff(true))
    expect(button(container, en['lab.rl.run'])).toBeTruthy()
  })
})

describe('lab copy', () => {
  it('names in the lede as many tools as the section mounts', () => {
    const { container } = wrap(<Lab />)
    const mounted = container.querySelectorAll('.lab-panel').length
    const word = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][mounted]
    expect(mounted).toBe(5)
    expect(en['lab.lede'].startsWith(`${word} tools`)).toBe(true)
    expect(en['lab.lede']).not.toMatch(/\bthree tools\b/i)
  })

  it('names the real parameter count in the neural playground lede', () => {
    const net = makeNet({ seed: 7 })
    const params = net.w1.length + net.b1.length + net.w2.length + 1
    expect(params).toBe(33)
    expect(en['lab.nn.lede']).toContain('thirty-three weights and biases')
    expect(en['lab.nn.lede']).not.toMatch(/two hundred/i)
  })
})

