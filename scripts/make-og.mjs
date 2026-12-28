#!/usr/bin/env node
/**
 * Regenerates `public/og-image.png` from the built site, so the share card cannot drift from the
 * design the way a hand-drawn one does.
 *
 * Usage:
 *   npm run build && npm run preview          # or any static server over `dist/`
 *   node scripts/make-og.mjs [url] [theme]
 *
 * Defaults: http://127.0.0.1:4173/ and the sunlit light theme. The card is always 1200 x 630.
 *
 * How it works: headless Chrome opens the page at 1400 x 735 - the 1200:630 aspect at a width where
 * the hero still owns its column - with motion off, then `Page.captureScreenshot` clips the viewport
 * at device scale 2. The 2800 x 1470 bitmap is downsampled in the page with a high-quality canvas
 * filter to exactly 1200 x 630 and written out. Floating controls are hidden for the frame, and
 * `document.fonts.ready` is awaited so no fallback font lands in the picture.
 *
 * No dependency beyond Node 22+ (global WebSocket) and a local Chrome.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'public/og-image.png')
const URL_TARGET = process.argv[2] || 'http://127.0.0.1:4173/'
const THEME = process.argv[3] || 'light'
const W = 1400
const H = 735
const CARD_W = 1200
const CARD_H = 630
const PORT = Number(process.env.OG_PORT || 9347)
const PROFILE = process.env.OG_PROFILE || join(tmpdir(), 'opencode-og-profile')

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean)

const chromePath = CHROME_CANDIDATES.find((p) => existsSync(p))
if (!chromePath) {
  console.error('No Chrome found. Set CHROME_PATH to the browser executable.')
  process.exit(1)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

rmSync(PROFILE, { recursive: true, force: true })
mkdirSync(PROFILE, { recursive: true })
mkdirSync(dirname(OUT), { recursive: true })

const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    `--window-size=${W},${H}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)

const cleanup = async () => {
  try {
    chrome.kill()
  } catch {
    /* already gone */
  }
  // Windows keeps a lock on the profile for a moment after the process dies; removing it is best
  // effort, so a successful run cannot fail on housekeeping.
  for (let i = 0; i < 20; i++) {
    try {
      rmSync(PROFILE, { recursive: true, force: true })
      return
    } catch {
      await sleep(250)
    }
  }
  console.warn('Could not remove ' + PROFILE + '; delete it by hand.')
}

async function devtoolsUrl() {
  for (let i = 0; i < 80; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      const page = targets.find((t) => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {
      /* browser not listening yet */
    }
    await sleep(250)
  }
  throw new Error('Chrome never opened a DevTools endpoint')
}

const ws = new WebSocket(await devtoolsUrl())
await new Promise((ok, fail) => {
  ws.onopen = ok
  ws.onerror = fail
})

let nextId = 1
const pending = new Map()
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data)
  const slot = pending.get(msg.id)
  if (!slot) return
  pending.delete(msg.id)
  msg.error ? slot.reject(new Error(JSON.stringify(msg.error))) : slot.resolve(msg.result)
}
const send = (method, params = {}) =>
  new Promise((ok, fail) => {
    const id = nextId++
    pending.set(id, { resolve: ok, reject: fail })
    ws.send(JSON.stringify({ id, method, params }))
  })
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text)
  }
  return res.result.value
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width: W,
    height: H,
    deviceScaleFactor: 2,
    mobile: false,
  })
  await send('Page.navigate', { url: URL_TARGET })
  await sleep(1200)

  // Same first visit a recruiter would have: English, the chosen theme, motion off. Storage is
  // cleared first so an earlier run cannot leave a language behind.
  await evaluate(`(() => {
    localStorage.clear()
    localStorage.setItem('ge-lang', 'en')
    localStorage.setItem('ge-theme', ${JSON.stringify(THEME)})
    localStorage.setItem('ge-motion', 'off')
  })()`)
  await send('Page.reload', { ignoreCache: true })
  await sleep(2600)
  await evaluate(`document.fonts.ready.then(() => true)`)
  await sleep(400)

  const geometry = await evaluate(`(() => {
    const box = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }
    }
    for (const sel of ['.chat-launcher', '.assistant-fab', '.to-top', '.section-rail', '.skip-link']) {
      for (const el of document.querySelectorAll(sel)) el.style.visibility = 'hidden'
    }
    document.documentElement.style.scrollBehavior = 'auto'
    window.scrollTo(0, 0)
    return { header: box('.site-header'), lede: box('.hero-lede'), row: box('.ticker, .hero-ticker') }
  })()`)
  await sleep(400)

  // The crop must include the whole lede and end on background, never through a line of text.
  if (!geometry.lede || geometry.lede.bottom > H - 40) {
    throw new Error(`hero does not fit the crop: ${JSON.stringify(geometry)}`)
  }

  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
    clip: { x: 0, y: 0, width: W, height: H, scale: 2 },
  })
  const raw = Buffer.from(data, 'base64')

  const downsampled = await evaluate(`(async () => {
    const blob = await (await fetch('data:image/png;base64,${data}')).blob()
    const bitmap = await createImageBitmap(blob)
    const canvas = document.createElement('canvas')
    canvas.width = ${CARD_W}
    canvas.height = ${CARD_H}
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, ${CARD_W}, ${CARD_H})
    return canvas.toDataURL('image/png').split(',')[1]
  })()`)

  writeFileSync(OUT, Buffer.from(downsampled, 'base64'))
  console.log(JSON.stringify({ wrote: OUT, from: [raw.length, 'bytes at 2x'], card: [CARD_W, CARD_H], theme: THEME, geometry }, null, 2))
} finally {
  await cleanup()
}
