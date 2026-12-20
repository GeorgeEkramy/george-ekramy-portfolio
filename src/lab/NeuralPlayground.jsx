import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n.jsx'
import { useCalm } from '../hooks/useMotion.js'
import { accuracy, loss, makeNet, PRESETS, presetPoints, predict, trainStep } from '../lab/neural.js'

const STEPS_PER_FRAME = 3
const STATS_EVERY = 120

/** One measurement of the current net and points, used by every path that shows or stops the numbers. */
const readStats = (net, points, epoch) => ({
  epoch,
  loss: loss(net, points),
  acc: accuracy(net, points),
})

/**
 * A canvas for placing points and drawing the boundary, plus the numbers that make the training
 * honest. The net lives in a ref because a 60 fps loop must not trigger 60 renders a second; the
 * numbers are flushed to state a few times a second instead.
 */
export function NeuralPlayground() {
  const { t } = useI18n()
  const calm = useCalm()
  const canvasRef = useRef(null)
  const wrapRef = useRef(null)
  const netRef = useRef(makeNet({ seed: 7 }))
  const pointsRef = useRef(presetPoints('xor'))
  const epochRef = useRef(0)
  const [points, setPoints] = useState(() => presetPoints('xor'))
  const [preset, setPreset] = useState('xor')
  const [running, setRunning] = useState(false)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [stats, setStats] = useState(() => readStats(netRef.current, pointsRef.current, 0))

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { width, height } = canvas
    if (!width || !height) return
    const net = netRef.current
    ctx.clearRect(0, 0, width, height)
    const cell = Math.max(6, Math.round(width / 52))
    for (let y = 0; y < height; y += cell) {
      for (let x = 0; x < width; x += cell) {
        const nx = ((x + cell / 2) / width) * 2 - 1
        const ny = 1 - ((y + cell / 2) / height) * 2
        const p = predict(net, nx, ny)
        ctx.fillStyle = `rgba(10, 132, 255, ${(p * 0.34).toFixed(3)})`
        ctx.fillRect(x, y, cell, cell)
        ctx.fillStyle = `rgba(255, 159, 10, ${((1 - p) * 0.34).toFixed(3)})`
        ctx.fillRect(x, y, cell, cell)
      }
    }
    const r = Math.max(3.5, width / 90)
    for (const point of pointsRef.current) {
      const px = ((point.x + 1) / 2) * width
      const py = ((1 - point.y) / 2) * height
      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      if (point.label) {
        ctx.fillStyle = '#3b9dff'
        ctx.fill()
      } else {
        ctx.strokeStyle = '#ff9f0a'
        ctx.lineWidth = Math.max(1.5, r / 2.4)
        ctx.stroke()
      }
    }
  }, [])

  // Size the backing store to the element, on DPR, and redraw on resize.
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

  // Redraw whenever the points change while paused (the loop repaints itself when running).
  useEffect(() => {
    pointsRef.current = points
    if (!running) paint()
  }, [points, running, paint])

  useEffect(() => {
    if (!running || calm) return
    let last = 0
    let handle = 0
    const tick = (time) => {
      const net = netRef.current
      for (let i = 0; i < STEPS_PER_FRAME; i++) trainStep(net, pointsRef.current, 0.5)
      epochRef.current += STEPS_PER_FRAME
      paint()
      if (time - last > STATS_EVERY) {
        last = time
        setStats(readStats(net, pointsRef.current, epochRef.current))
      }
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [running, calm, paint])

  const syncStats = useCallback(() => {
    setStats(readStats(netRef.current, pointsRef.current, epochRef.current))
  }, [])

  useEffect(() => {
    if (calm && running) {
      syncStats()
      setRunning(false)
    }
  }, [calm, running, syncStats])

  const reset = useCallback((next = preset, nextPoints = null) => {
    netRef.current = makeNet({ seed: 7 })
    const pts = nextPoints || presetPoints(next)
    pointsRef.current = pts
    setPoints(pts)
    epochRef.current = 0
    setStats(readStats(netRef.current, pts, 0))
    setRunning(false)
    requestAnimationFrame(paint)
  }, [preset, paint])

  const start = () => {
    if (!running && calm) {
      // Calm mode: no continuous animation, so train a visible batch in one go instead.
      const net = netRef.current
      for (let i = 0; i < 120; i++) trainStep(net, pointsRef.current, 0.5)
      epochRef.current += 120
      setStats(readStats(net, pointsRef.current, epochRef.current))
      paint()
      return
    }
    if (running) {
      // Measure before stopping so epochs trained since the last 120 ms flush are not lost.
      syncStats()
      setRunning(false)
      return
    }
    setRunning(true)
  }

  const addPoint = (event) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const y = 1 - ((event.clientY - rect.top) / rect.height) * 2
    const label = event.shiftKey ? 0 : 1
    const next = [...pointsRef.current, { x, y, label }]
    pointsRef.current = next
    setPoints(next)
    setStats(readStats(netRef.current, next, epochRef.current))
    requestAnimationFrame(paint)
  }

  const choose = (event) => {
    const next = event.target.value
    setPreset(next)
    reset(next)
  }

  const summary = useMemo(
    () =>
      t('lab.nn.summary', {
        a: points.filter((p) => p.label).length,
        b: points.filter((p) => !p.label).length,
        acc: Math.round(stats.acc * 100),
      }),
    [points, stats.acc, t],
  )

  return (
    <div className="lab-panel lab-tool">
      <h3 className="lab-tool-title">{t('lab.nn.title')}</h3>
      <p className="lab-tool-lede">{t('lab.nn.lede')}</p>

      <div className="lab-canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="lab-canvas"
          style={{ blockSize: '300px' }}
          onClick={addPoint}
          aria-hidden="true"
        />
      </div>

      <div className="lab-actions">
        <button type="button" className="btn btn-primary" onClick={start}>
          {running ? t('lab.pause') : t('lab.train')}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => reset()}>
          {t('lab.reset')}
        </button>
        <label className="lab-select">
          <span>{t('lab.nn.pattern')}</span>
          <select value={preset} onChange={choose}>
            {PRESETS.map((name) => (
              <option key={name} value={name}>
                {t(`lab.nn.${name}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <dl className="lab-stats">
        <div>
          <dt>{t('lab.nn.epoch')}</dt>
          <dd>{stats.epoch}</dd>
        </div>
        <div>
          <dt>{t('lab.nn.loss')}</dt>
          <dd>{stats.loss.toFixed(3)}</dd>
        </div>
        <div>
          <dt>{t('lab.nn.acc')}</dt>
          <dd>{Math.round(stats.acc * 100)}%</dd>
        </div>
      </dl>

      <p className="lab-hint">{t('lab.nn.hint')}</p>
      {/* The summary announces on pause and after a click; while the loop runs it stays silent so a
          screen reader is not read the same percentage eight times a second. */}
      <p className="lab-sr" role="status" aria-live={running ? 'off' : 'polite'}>
        {summary}
      </p>
    </div>
  )
}
