import fs from 'node:fs'
import path from 'node:path'
import { Fragment, createElement } from 'react'
import { render, act } from '@testing-library/react'
import { computeTier, applyTier, motion, syncSend } from '../src/motion.js'
import { useScrollProgress } from '../src/hooks/useMotion.js'

const setNav = (o) => { for (const [k, v] of Object.entries(o)) Object.defineProperty(navigator, k, { value: v, configurable: true }) }
beforeEach(() => { motion.userOff = false; setNav({ deviceMemory: 8, hardwareConcurrency: 8, connection: undefined }) })

describe('quality tier', () => {
  it('strong device is tier 3', () => expect(computeTier()).toBe(3))
  it('weak memory or cores step down', () => {
    setNav({ deviceMemory: 2 }); expect(computeTier()).toBe(1)
    setNav({ deviceMemory: 4 }); expect(computeTier()).toBe(2)
    setNav({ deviceMemory: 8, hardwareConcurrency: 2 }); expect(computeTier()).toBe(1)
    setNav({ hardwareConcurrency: 4 }); expect(computeTier()).toBe(2)
  })
  it('Save-Data caps at 1 and makes surfaces solid', () => {
    setNav({ connection: { saveData: true } }); expect(computeTier()).toBe(1)
    applyTier(); expect(document.documentElement.hasAttribute('data-solid')).toBe(true)
  })
  it('user off is tier 0 and sets data-fx', () => {
    motion.userOff = true; applyTier()
    expect(motion.tier).toBe(0); expect(document.documentElement.dataset.fx).toBe('0')
  })
  it('missing hardware info defaults sensibly', () => {
    setNav({ deviceMemory: undefined, hardwareConcurrency: undefined }); expect(computeTier()).toBe(2)
  })
})

describe('scroll progress', () => {
  const frames = []
  let observers = []
  class MockResizeObserver {
    constructor(cb) { this.cb = cb; this.targets = []; this.disconnected = false; observers.push(this) }
    observe(target) { this.targets.push(target) }
    disconnect() { this.disconnected = true }
  }
  const setMetrics = ({ scrollHeight, innerHeight, scrollY }) => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: scrollHeight, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: innerHeight, configurable: true })
    Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true })
  }
  const flush = () => act(() => { while (frames.length) frames.shift()(16) })
  function Harness() {
    const ref = useScrollProgress()
    return createElement(
      Fragment,
      null,
      createElement('div', { className: 'hero' }),
      createElement('span', { 'data-testid': 'bar', ref }),
    )
  }

  beforeEach(() => {
    frames.length = 0
    observers = []
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { frames.push(cb); return frames.length })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    delete document.documentElement.scrollHeight
    delete window.innerHeight
    delete window.scrollY
  })

  const ratio = (bar) => Number(bar.style.transform.match(/scaleX\(([-\d.]+)\)/)?.[1])

  it('measures the page max at mount and follows scroll in one frame per burst', () => {
    setMetrics({ scrollHeight: 10000, innerHeight: 1000, scrollY: 0 })
    const { getByTestId } = render(createElement(Harness))
    const bar = getByTestId('bar')
    const hero = document.querySelector('.hero')
    expect(bar.style.transform).toBe('scaleX(0)')
    expect(hero.style.getPropertyValue('--sy')).toBe('0')
    expect(observers).toHaveLength(1)
    expect(observers[0].targets).toEqual([document.body])

    setMetrics({ scrollHeight: 10000, innerHeight: 1000, scrollY: 4500 })
    act(() => { window.dispatchEvent(new Event('scroll')); window.dispatchEvent(new Event('scroll')) })
    expect(frames).toHaveLength(1)
    flush()
    expect(ratio(bar)).toBeCloseTo(0.5, 5)
    expect(hero.style.getPropertyValue('--sy')).toBe('1400')
  })

  it('recalculates after layout height changes while scroll position stays fixed', () => {
    setMetrics({ scrollHeight: 14000, innerHeight: 800, scrollY: 5218 })
    const { getByTestId } = render(createElement(Harness))
    const bar = getByTestId('bar')
    expect(ratio(bar)).toBeCloseTo(5218 / 13200, 5)

    setMetrics({ scrollHeight: 14224, innerHeight: 800, scrollY: 5218 })
    act(() => { observers[0].cb([]); observers[0].cb([]) })
    expect(frames).toHaveLength(1)
    flush()
    expect(ratio(bar)).toBeCloseTo(5218 / 13424, 5)
    expect(document.querySelector('.hero').style.getPropertyValue('--sy')).toBe('1400')
  })

  it('falls back to window resize without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    setMetrics({ scrollHeight: 5000, innerHeight: 1000, scrollY: 1000 })
    const { getByTestId } = render(createElement(Harness))
    const bar = getByTestId('bar')
    expect(ratio(bar)).toBeCloseTo(0.25, 5)

    setMetrics({ scrollHeight: 6000, innerHeight: 1000, scrollY: 1000 })
    act(() => { window.dispatchEvent(new Event('resize')) })
    flush()
    expect(ratio(bar)).toBeCloseTo(0.2, 5)
  })

  it('disconnects its observer and listeners on unmount', () => {
    setMetrics({ scrollHeight: 10000, innerHeight: 1000, scrollY: 1000 })
    const { unmount } = render(createElement(Harness))
    expect(observers[0].disconnected).toBe(false)
    unmount()
    expect(observers[0].disconnected).toBe(true)
    frames.length = 0
    act(() => {
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('resize'))
    })
    expect(frames).toHaveLength(0)
  })
})

describe('BroadcastChannel sync', () => {
  it('send never throws, even with odd payloads', () => {
    expect(() => { syncSend({ t: 'theme', v: 'dark' }); syncSend(undefined); syncSend(() => {}) }).not.toThrow()
  })
  it('uses BroadcastChannel only (no sockets/network in the engine)', async () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/motion.js'), 'utf8')
    expect(/WebSocket|XMLHttpRequest|fetch\(|sendBeacon|requestPermission\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''))).toBe(false)
  })
})
