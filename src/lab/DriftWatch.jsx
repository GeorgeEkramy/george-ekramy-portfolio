import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n.jsx'
import { useCalm } from '../hooks/useMotion.js'
import { detect, makeSeries, moments } from '../lab/signal.js'

const N = 240
const WINDOW = 24
const THRESHOLD = 4
const W = 600
const H = 220
const X = (i) => (i / (N - 1)) * W
const MIN = 5
const MAX = 27
const Y = (v) => H - ((v - MIN) / (MAX - MIN)) * H
const TICK = 120

/**
 * A streaming chart with a causal detector. The series is generated once per (seed, fault) pair,
 * so the past never changes when a fault is injected and the alarm can be compared with the truth.
 */
export function DriftWatch() {
  const { t } = useI18n()
  const calm = useCalm()
  const [faultAt, setFaultAt] = useState(null)
  const series = useMemo(() => makeSeries({ n: N, seed: 5, faultAt }), [faultAt])
  const [head, setHead] = useState(60)
  const [running, setRunning] = useState(false)

  const { flags, z, alarms } = useMemo(() => detect(series, { window: WINDOW, threshold: THRESHOLD }), [series])
  const band = useMemo(() => {
    const upper = []
    const lower = []
    for (let i = 0; i < N; i++) {
      if (i < WINDOW) {
        upper.push(null)
        lower.push(null)
        continue
      }
      const { mean, sd } = moments(series.slice(i - WINDOW, i).map((p) => p.value))
      upper.push(mean + THRESHOLD * sd)
      lower.push(mean - THRESHOLD * sd)
    }
    return { upper, lower }
  }, [series])

  useEffect(() => {
    if (!running || calm) return
    const id = setInterval(() => setHead((h) => (h < N ? h + 1 : h)), TICK)
    return () => clearInterval(id)
  }, [running, calm])

  useEffect(() => {
    if (head >= N && running) setRunning(false)
  }, [head, running])

  useEffect(() => {
    if (calm && running) setRunning(false)
  }, [calm, running])

  const last = head - 1
  const seen = alarms.filter((i) => i < head)
  const lastAlarm = seen.length ? seen[seen.length - 1] : null
  // An alarm latches for one detector window after it clears, so a brief excursion is visible on
  // screen instead of flashing for two samples.
  const latched = lastAlarm != null && last - lastAlarm <= WINDOW
  const shown = series.slice(0, head)

  const line = shown.map((p) => `${X(p.i).toFixed(1)},${Y(p.value).toFixed(1)}`).join(' ')
  const upperPath = band.upper
    .map((v, i) => (v == null || i >= head ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`))
    .filter(Boolean)
  const lowerPath = band.lower
    .map((v, i) => (v == null || i >= head ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`))
    .filter(Boolean)
  const area = upperPath.length && lowerPath.length ? `${upperPath.join(' ')} ${[...lowerPath].reverse().join(' ')}` : null

  const inject = () => {
    // Near the end of the stream, restart just before the visible head so the fault is on screen.
    const at = head >= N - 12 ? 60 : head
    if (at === 60) setHead(60)
    setFaultAt(at)
    // Calm mode: no animation. Jump straight to the window after the fault; the alarm, the reading
    // and the z-score are all still there, only the waiting is gone.
    if (calm) {
      setHead(Math.min(N, at + Math.floor(WINDOW / 2)))
      setRunning(false)
      return
    }
    setRunning(true)
  }

  const toggle = () => {
    if (running) {
      setRunning(false)
      return
    }
    if (calm) {
      setHead(N)
      return
    }
    setRunning(true)
  }

  const reset = () => {
    setFaultAt(null)
    setHead(60)
    setRunning(false)
  }

  return (
    <div className="lab-panel lab-tool">
      <h3 className="lab-tool-title">{t('lab.anom.title')}</h3>
      <p className="lab-tool-lede">{t('lab.anom.lede')}</p>

      <div className="lab-chart">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="lab-svg"
          role="img"
          aria-label={t('lab.anom.canvas', { n: shown.length, a: seen.length })}
        >
          {[8, 12, 16, 20, 24].map((v) => (
            <line key={v} x1="0" x2={W} y1={Y(v)} y2={Y(v)} className="lab-gridline" />
          ))}
          {area ? <polygon points={area} className="lab-band" /> : null}
          {faultAt != null && faultAt < head ? (
            <line x1={X(faultAt)} x2={X(faultAt)} y1="0" y2={H} className="lab-fault" />
          ) : null}
          <polyline points={line} className="lab-line" />
          {seen.map((i) => (
            <circle key={i} cx={X(i)} cy={Y(series[i].value)} r="3.2" className="lab-alarm" />
          ))}
        </svg>
      </div>

      <div className="lab-actions">
        <button type="button" className="btn btn-primary" onClick={toggle} disabled={head >= N}>
          {running ? t('lab.pause') : t('lab.start')}
        </button>
        <button type="button" className="btn btn-ghost" onClick={inject}>
          {t('lab.anom.inject')}
        </button>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          {t('lab.reset')}
        </button>
      </div>

      <dl className="lab-stats">
        <div>
          <dt>{t('lab.anom.value')}</dt>
          <dd>{last >= 0 ? series[last].value.toFixed(2) : '-'}</dd>
        </div>
        <div>
          <dt>{t('lab.anom.score')}</dt>
          <dd>{last >= 0 ? z[last].toFixed(2) : '-'}</dd>
        </div>
        <div>
          <dt>{t('lab.anom.count')}</dt>
          <dd>
            {seen.length}
            {lastAlarm != null ? <small> · {t('lab.anom.last', { n: lastAlarm })}</small> : null}
          </dd>
        </div>
      </dl>

      <p className={`lab-state${latched ? ' is-alert' : ''}`} role="status">
        {latched ? t('lab.anom.alert') : t('lab.anom.normal')}
      </p>
      <p className="lab-hint">{t('lab.anom.hint', { w: WINDOW, z: THRESHOLD })}</p>
    </div>
  )
}
