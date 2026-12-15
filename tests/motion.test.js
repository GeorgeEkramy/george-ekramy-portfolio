import fs from 'node:fs'
import path from 'node:path'
import { computeTier, applyTier, motion, syncSend } from '../src/motion.js'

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

describe('BroadcastChannel sync', () => {
  it('send never throws, even with odd payloads', () => {
    expect(() => { syncSend({ t: 'theme', v: 'dark' }); syncSend(undefined); syncSend(() => {}) }).not.toThrow()
  })
  it('uses BroadcastChannel only (no sockets/network in the engine)', async () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/motion.js'), 'utf8')
    expect(/WebSocket|XMLHttpRequest|fetch\(|sendBeacon|requestPermission\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''))).toBe(false)
  })
})
