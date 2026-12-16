import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n.jsx'
import { mulberry32 } from '../lab/random.js'
import { act, episode, makeEnv, makeQ, MAX_STEPS, step, train } from '../lab/rl.js'

const BATCH = 300
const VALIDATION = 8
const VALIDATION_SEED = 1234

/** True when the site is in calm mode, so an animation should play itself out instead. */
const calm = () => typeof document !== 'undefined' && document.documentElement.dataset.fx === '0'

/** Mean survival of the greedy policy over a fixed set of episodes, used to keep the best table. */
function evaluate(q) {
  const rng = mulberry32(VALIDATION_SEED)
  let total = 0
  for (let i = 0; i < VALIDATION; i++) total += episode(q, rng, { learn: false }).steps
  return total / VALIDATION
}

/** Runs one greedy episode to the end without drawing, for the calm-mode path. */
function playOut(q, seed) {
  const env = makeEnv(mulberry32(seed))
  for (;;) {
    const a = act(q, env.state, 0, null)
    if (step(env, a).done) break
  }
  return env
}

/**
 * Cart-pole, trained in the tab. The working table is what training updates; the best table is a copy
 * kept only when it measures better on a fixed validation set, so pressing Train again can improve the
 * showpiece but never ruin it.
 */
export function CartPole() {
  const { t } = useI18n()
  const canvasRef = useRef(null)
  const wrapRef = useRef(null)
  const qRef = useRef(makeQ())
  const bestRef = useRef(makeQ())
  const envRef = useRef(null)
  const rafRef = useRef(0)
  const episodesRef = useRef(0)
  const epsilonRef = useRef(1)
  const runsRef = useRef([])
  const scoreRef = useRef(-1)
  const runSeedRef = useRef(7)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [episodes, setEpisodes] = useState(0)
  const [best, setBest] = useState(0)
  const [epsilon, setEpsilon] = useState(1)
  const [last, setLast] = useState(0)
  const [running, setRunning] = useState(false)

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { width, height } = canvas
    if (!width || !height) return
    const env = envRef.current
    const [x, , theta] = env ? env.state : [0, 0, 0, 0]
    ctx.clearRect(0, 0, width, height)
    const mid = height * 0.66
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
    ctx.lineWidth = 1
    for (const limit of [-2.4, 2.4]) {
      const px = width / 2 + (limit / 2.4) * (width * 0.4)
      ctx.beginPath()
      ctx.moveTo(px, mid - 14)
      ctx.lineTo(px, mid + 14)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(0, mid)
    ctx.lineTo(width, mid)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.stroke()

    const cartW = Math.max(44, width * 0.12)
    const cartH = cartW * 0.42
    const cx = width / 2 + (x / 2.4) * (width * 0.4)
    const pole = Math.min(height * 0.52, width * 0.34)
    const tipX = cx + Math.sin(theta) * pole
    const tipY = mid - cartH / 2 - Math.cos(theta) * pole

    ctx.strokeStyle = '#3b9dff'
    ctx.lineWidth = Math.max(3, width / 160)
    ctx.beginPath()
    ctx.moveTo(cx, mid - cartH / 2)
    ctx.lineTo(tipX, tipY)
    ctx.stroke()
    ctx.fillStyle = '#3b9dff'
    ctx.beginPath()
    ctx.arc(tipX, tipY, Math.max(4, width / 120), 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = 'rgba(255, 159, 10, 0.9)'
    ctx.fillRect(cx - cartW / 2, mid - cartH / 2, cartW, cartH)
  }, [])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const measure = () => {
      const rect = wrap.getBoundingClientRect()
      setSize({ w: Math.round(rect.width), h: Math.round(rect.height) })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !size.w) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(size.w * dpr)
    canvas.height = Math.round(size.h * dpr)
    paint()
  }, [size, paint])

  useEffect(() => () => cancelAnimationFrame(rafRef.current), [])

  const policy = () => (bestRef.current.some((v) => v !== 0) ? bestRef.current : qRef.current)

  const learn = () => {
    cancelAnimationFrame(rafRef.current)
    setRunning(false)
    const q = qRef.current
    const result = train(q, BATCH, { seed: 3 + episodesRef.current, epsilon: epsilonRef.current })
    episodesRef.current += BATCH
    epsilonRef.current = result.epsilon
    runsRef.current = runsRef.current.concat(result.runs).slice(-60)
    const score = evaluate(q)
    if (score > scoreRef.current) {
      scoreRef.current = score
      bestRef.current = q.slice()
    }
    setEpisodes(episodesRef.current)
    setEpsilon(epsilonRef.current)
    setBest(Math.round(scoreRef.current))
    paint()
  }

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    setRunning(false)
  }, [])

  const run = () => {
    cancelAnimationFrame(rafRef.current)
    const table = policy()
    if (calm()) {
      // No animation: play the episode out, leave the final frame and the number on screen.
      const env = playOut(table, runSeedRef.current++)
      envRef.current = env
      setLast(env.steps)
      paint()
      return
    }
    const env = makeEnv(mulberry32(runSeedRef.current++))
    envRef.current = env
    setLast(0)
    setRunning(true)
    const tick = () => {
      // Two physics steps per frame: 0.04 s of simulated time, so a full episode is readable.
      for (let i = 0; i < 2; i++) {
        const a = act(table, env.state, 0, null)
        if (step(env, a).done) {
          setLast(env.steps)
          setRunning(false)
          paint()
          return
        }
      }
      paint()
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  const reset = () => {
    cancelAnimationFrame(rafRef.current)
    qRef.current = makeQ()
    bestRef.current = makeQ()
    scoreRef.current = -1
    envRef.current = null
    episodesRef.current = 0
    epsilonRef.current = 1
    runsRef.current = []
    setEpisodes(0)
    setBest(0)
    setEpsilon(1)
    setLast(0)
    setRunning(false)
    paint()
  }

  const bars = runsRef.current
  const summary = t('lab.rl.canvas', {
    x: envRef.current ? envRef.current.state[0].toFixed(2) : '0.00',
    a: envRef.current ? ((envRef.current.state[2] * 180) / Math.PI).toFixed(1) : '0.0',
  })

  return (
    <div className="lab-panel lab-tool">
      <h3 className="lab-tool-title">{t('lab.rl.title')}</h3>
      <p className="lab-tool-lede">{t('lab.rl.lede')}</p>

      <div className="lab-canvas-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} className="lab-canvas lab-canvas-static" style={{ blockSize: '240px' }} aria-hidden="true" />
        <p className="lab-sr" role="status" aria-live="polite">
          {summary}
        </p>
      </div>

      <div className="lab-actions">
        <button className="btn btn-primary" type="button" onClick={learn}>
          {t('lab.rl.train')}
        </button>
        <button className="btn btn-ghost" type="button" onClick={running ? stop : run}>
          {running ? t('lab.pause') : t('lab.rl.run')}
        </button>
        <button className="btn btn-ghost" type="button" onClick={reset} disabled={!episodes && !last}>
          {t('lab.reset')}
        </button>
      </div>

      <dl className="lab-stats">
        <div>
          <dt>{t('lab.rl.episodes')}</dt>
          <dd>{episodes}</dd>
        </div>
        <div>
          <dt>{t('lab.rl.best')}</dt>
          <dd>{best || '–'}</dd>
        </div>
        <div>
          <dt>{t('lab.rl.last')}</dt>
          <dd>{last || '–'}</dd>
        </div>
        <div>
          <dt>{t('lab.rl.epsilon')}</dt>
          <dd>{epsilon.toFixed(2)}</dd>
        </div>
      </dl>

      {bars.length ? (
        <div className="rl-curve" aria-hidden="true">
            <svg viewBox={`0 0 ${bars.length} 40`} preserveAspectRatio="none">
            {bars.map((v, i) => (
              <rect
                key={i}
                x={i + 0.1}
                y={40 - (v / MAX_STEPS) * 40}
                width={0.8}
                height={Math.max(0.6, (v / MAX_STEPS) * 40)}
              />
            ))}
          </svg>
        </div>
      ) : null}

      <p className="lab-hint">{t('lab.rl.hint')}</p>
    </div>
  )
}
