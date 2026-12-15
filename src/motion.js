/*
 * Input-reactive motion engine. Plain browser APIs, no libraries, no network.
 *
 * - Every capability is feature-detected on its own. A missing sensor means that source stays silent,
 *   nothing else changes. Nothing needed to read or use the page depends on any of these inputs.
 * - All sources feed ONE shared "lean" vector (--px/--py) plus a horizontal nudge (--wx), written to the hero element as CSS custom properties. So a trackpad's horizontal
 *   scroll, a mouse, a phone's tilt and a touch swipe all drive the same visual response.
 * - A quality tier (0..3) is derived from reduced-motion, Save-Data, memory, cores, battery and a
 *   measured frame budget. It is re-evaluated on visibility and battery changes.
 * - No permission prompts anywhere. Sensors are used only where the browser gives them freely.
 * - Cross-tab sync (theme and language) uses BroadcastChannel. This is the no-server equivalent of a WebSocket fan-out:
 *   same-origin tabs and windows only, nothing leaves the browser, no socket and no network call.
 */

const root = document.documentElement
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener() {}, removeEventListener() {} })
const onMq = (m, fn) => (m.addEventListener ? m.addEventListener('change', fn) : m.addListener?.(fn))

const OFF_KEY = 'ge-motion'

const subs = new Set()
export const motion = {
  tier: 3,
  userOff: false,
  sensorsOn: false,
  subscribe(fn) {
    subs.add(fn)
    return () => subs.delete(fn)
  },
  snapshot() {
    return `${this.tier}|${this.userOff}|${this.sensorsOn}`
  },
}
const notify = () => subs.forEach((f) => f())

const store = {
  get(k) {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set(k, v) {
    try {
      v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v)
    } catch {
      /* storage blocked: the choice still applies for this visit */
    }
  },
}

/* ------------------------------ cross-tab sync ----------------------------- */
let channel = null
try {
  channel = 'BroadcastChannel' in window ? new BroadcastChannel('ge-portfolio-sync') : null
} catch {
  channel = null
}
export function syncSend(msg) {
  try {
    channel?.postMessage(msg)
  } catch {
    /* closed channel: ignore */
  }
}

/* ------------------------------ quality tier ------------------------------- */
let measuredCap = 3
let batteryLow = false
const reduceMq = mq('(prefers-reduced-motion: reduce)')
const transMq = mq('(prefers-reduced-transparency: reduce)')

export function computeTier() {
  if (motion.userOff || reduceMq.matches) return 0
  const nav = navigator
  const conn = nav.connection || {}
  const mem = nav.deviceMemory
  const cores = nav.hardwareConcurrency || 4
  let t = 3
  if (conn.saveData) t = Math.min(t, 1)
  if (mem && mem <= 2) t = Math.min(t, 1)
  else if (mem && mem <= 4) t = Math.min(t, 2)
  if (cores <= 2) t = Math.min(t, 1)
  else if (cores <= 4) t = Math.min(t, 2)
  if (batteryLow) t = Math.min(t, 1)
  return Math.min(t, measuredCap)
}

export function applyTier() {
  motion.tier = computeTier()
  root.dataset.fx = String(motion.tier)
  const saveData = !!(navigator.connection && navigator.connection.saveData)
  root.toggleAttribute('data-lite', motion.tier <= 1 && !reduceMq.matches && !motion.userOff)
  root.toggleAttribute('data-solid', transMq.matches || saveData)
  if (motion.tier < 2) resetVars()
  notify()
}

function measureFrames(ms = 1400) {
  return new Promise((resolve) => {
    let last = 0
    let n = 0
    let sum = 0
    const t0 = performance.now()
    const f = (ts) => {
      if (last) {
        sum += ts - last
        n += 1
      }
      last = ts
      if (ts - t0 < ms && !document.hidden) requestAnimationFrame(f)
      else resolve(n > 5 ? sum / n : 16.7)
    }
    requestAnimationFrame(f)
  })
}

async function reassess() {
  const avg = await measureFrames()
  measuredCap = avg > 34 ? 1 : avg > 22 ? 2 : 3
  applyTier()
}

/* ------------------------------ input signals ------------------------------ */
let hero = null
const target = { x: 0, y: 0 }
const cur = { x: 0, y: 0, wx: 0 }
let wxTarget = 0
// scroll velocity, signed, -1..1 (svT is the raw target, sv the eased value)
let svT = 0
let sv = 0
let raf = 0
let lastInput = 0
let lastLocal = 0
let sensorSeen = 0
let usingSensor = false

function heroEl() {
  if (!hero || !hero.isConnected) hero = document.querySelector('.hero')
  return hero
}
function resetVars() {
  const h = heroEl()
  if (!h) return
  for (const k of ['--px', '--py', '--wx']) h.style.removeProperty(k)
  for (const k of ['--lxn', '--lyn', '--sv', '--svs']) root.style.removeProperty(k)
  cur.x = cur.y = cur.wx = 0
  svT = sv = 0
}

function kick() {
  lastInput = performance.now()
  if (root.dataset.idle) delete root.dataset.idle
  if (!raf && motion.tier >= 2 && !document.hidden) raf = requestAnimationFrame(frame)
}

function frame() {
  raf = 0
  if (motion.tier < 2 || document.hidden) return
  const h = heroEl()
  // ease toward targets (spring-like, frame-rate independent enough for a 60/120Hz mix)
  cur.x += (target.x - cur.x) * 0.12
  cur.y += (target.y - cur.y) * 0.12
  wxTarget *= 0.94
  cur.wx += (wxTarget - cur.wx) * 0.12
  svT *= 0.9
  sv += (svT - sv) * 0.2
  // Light + depth variables on the root: one write per frame, every glass panel reads them.
  root.style.setProperty('--lxn', cur.x.toFixed(3))
  root.style.setProperty('--lyn', cur.y.toFixed(3))
  if (motion.tier >= 3) {
    root.style.setProperty('--sv', Math.abs(sv).toFixed(3))
    root.style.setProperty('--svs', sv.toFixed(3))
  }
  if (h) {
    h.style.setProperty('--px', cur.x.toFixed(3))
    h.style.setProperty('--py', cur.y.toFixed(3))
    h.style.setProperty('--wx', cur.wx.toFixed(3))
  }
  const moving =
    Math.abs(target.x - cur.x) > 0.002 || Math.abs(target.y - cur.y) > 0.002 || Math.abs(wxTarget) > 0.004 || Math.abs(cur.wx) > 0.004 || Math.abs(sv) > 0.01 || Math.abs(svT) > 0.01
  if (moving) raf = requestAnimationFrame(frame)
  else if (performance.now() - lastInput > 20000) root.dataset.idle = '1'
}

function setLean(x, y, fromRemote) {
  target.x = clamp(x, -1, 1)
  target.y = clamp(y, -1, 1)
  if (!fromRemote) lastLocal = performance.now()
  kick()
}

let lastY = 0
let lastT = 0
let dirNow = 1

function bind() {
  const opts = { passive: true }

  // mouse / pen / trackpad cursor
  window.addEventListener(
    'pointermove',
    (e) => {
      if (motion.tier < 2) return
      if (e.pointerType === 'touch') return
      usingSensor = false
      setLean((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
    },
    opts,
  )
  document.addEventListener('pointerleave', () => motion.tier >= 2 && setLean(0, 0), opts)

  window.addEventListener('pointerdown', () => { root.dataset.input = 'pointer' }, opts)

  // horizontal scroll, shift+wheel, trackpad two-finger sideways swipe
  window.addEventListener(
    'wheel',
    (e) => {
      if (motion.tier < 2 || e.ctrlKey) return
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
      if (Math.abs(dx) > Math.abs(e.deltaY) * 0.6 || e.shiftKey) {
        wxTarget = clamp(wxTarget + dx * 0.004, -1, 1)
        kick()
      }
    },
    opts,
  )

  // finger position while dragging lights the glass the way a cursor does
  window.addEventListener('touchmove', (e) => {
    if (motion.tier < 2 || !e.touches[0]) return
    setLean((e.touches[0].clientX / window.innerWidth) * 2 - 1, (e.touches[0].clientY / window.innerHeight) * 2 - 1)
  }, opts)
  window.addEventListener('touchend', () => { if (motion.tier >= 2) setLean(0, 0) }, opts)

  // touch swipe direction
  let sx = 0
  let sy = 0
  window.addEventListener('touchstart', (e) => {
    sx = e.touches[0].clientX
    sy = e.touches[0].clientY
  }, opts)
  window.addEventListener('touchend', (e) => {
    if (motion.tier < 2 || !e.changedTouches[0]) return
    const dx = e.changedTouches[0].clientX - sx
    const dy = e.changedTouches[0].clientY - sy
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      wxTarget = clamp(wxTarget + Math.sign(dx) * 0.7, -1, 1)
      kick()
    }
  }, opts)

  // scroll velocity + direction (direction flips the reveal slide direction)
  window.addEventListener(
    'scroll',
    () => {
      const now = performance.now()
      const y = window.scrollY
      if (lastT) {
        const dy = y - lastY
                if (Math.abs(dy) > 2) {
          const dir = dy > 0 ? 1 : -1
          if (dir !== dirNow) {
            dirNow = dir
            root.style.setProperty('--rv', String(dir))
          }
        }
      }
      if (lastT && motion.tier >= 2 && now > lastT) {
        svT = clamp((y - lastY) / (now - lastT) / 2.5, -1, 1)
        kick()
      }
      lastY = y
      lastT = now
    },
    opts,
  )

  // keyboard: mark input mode, pulse the surface that receives focus
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') root.dataset.input = 'keyboard'
    kick()
  })
  document.addEventListener('focusin', (e) => {
    if (root.dataset.input !== 'keyboard' || motion.tier < 2) return
    const s = e.target.closest?.('.card,.skill-card,.cred,.contact-panel')
    if (!s) return
    s.classList.add('kb-pulse')
    window.setTimeout(() => s.classList.remove('kb-pulse'), 700)
  })

  // visibility: stop all work when hidden, re-measure when back
  document.addEventListener('visibilitychange', () => {
    root.toggleAttribute('data-hidden', document.hidden)
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
    } else {
      reassess()
      kick()
    }
  })
}

/* ------------------------------ device sensors ----------------------------- */
let sensorBound = false
function onOrientation(e) {
  if (motion.tier < 2 || e.gamma == null || e.beta == null) return
  sensorSeen = performance.now()
  if (!(performance.now() - lastLocal < 1500)) {
    usingSensor = true
    // gamma: left/right, beta: front/back. ~30deg of tilt spans the full range around a relaxed 45deg hold.
    setLean(clamp(e.gamma / 30, -1, 1), clamp((e.beta - 45) / 30, -1, 1), true)
  }
}
function onDeviceMotion(e) {
  // Accelerometer fallback for devices that expose motion but not fused orientation.
  if (motion.tier < 2 || performance.now() - sensorSeen < 1000) return
  const g = e.accelerationIncludingGravity
  if (!g || g.x == null || g.y == null) return
  if (!(performance.now() - lastLocal < 1500)) setLean(clamp(-g.x / 6, -1, 1), clamp((g.y - 5) / -6, -1, 1), true)
}
function bindSensors() {
  if (sensorBound) return
  sensorBound = true
  window.addEventListener('deviceorientation', onOrientation, { passive: true })
  window.addEventListener('devicemotion', onDeviceMotion, { passive: true })
  motion.sensorsOn = true
  notify()
}

export function setMotionOff(off) {
  motion.userOff = !!off
  store.set(OFF_KEY, off ? 'off' : null)
  applyTier()
}

/* ---------------------------------- boot ----------------------------------- */
let booted = false
export function initMotion() {
  if (booted) return
  booted = true
  motion.userOff = store.get(OFF_KEY) === 'off'
  applyTier()
  onMq(reduceMq, applyTier)
  onMq(transMq, applyTier)
  navigator.connection?.addEventListener?.('change', applyTier)
  bind()

  // Sensors: automatic where the browser allows it, a tap on iOS.
  // iOS Safari gates these behind a permission prompt. We never prompt, on any platform, so there
  // iOS motion comes from touch, swipe, scroll and pointer only.
  const O = window.DeviceOrientationEvent
  const M = window.DeviceMotionEvent
  const needsPrompt = (O && typeof O.requestPermission === 'function') || (M && typeof M.requestPermission === 'function')
  if ((O || M) && !needsPrompt) bindSensors()

  // Battery (Chromium): step down when low and unplugged.
  if (navigator.getBattery) {
    navigator
      .getBattery()
      .then((b) => {
        const upd = () => {
          batteryLow = !b.charging && b.level <= 0.2
          applyTier()
        }
        b.addEventListener('levelchange', upd)
        b.addEventListener('chargingchange', upd)
        upd()
      })
      .catch(() => {})
  }

  // Cross-tab live sync (BroadcastChannel). Only whitelisted, clamped values are accepted.
  if (channel) {
    channel.onmessage = (ev) => {
      const m = ev.data
      if (!m || typeof m !== 'object') return
      if (m.t === 'theme' || m.t === 'lang') {
        window.dispatchEvent(new CustomEvent('ge:sync', { detail: { t: m.t, v: String(m.v).slice(0, 8) } }))
      }
    }
  }

  const start = () => window.setTimeout(reassess, 500)
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
}
