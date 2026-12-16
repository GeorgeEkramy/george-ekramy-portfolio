import { useMemo, useState } from 'react'
import { useI18n } from '../i18n.jsx'
import {
  clampX,
  contributions,
  DEFAULT_X,
  FEATURES,
  makeDataset,
  metricsAt,
  predict,
  trainClassifier,
} from '../lab/classify.js'

/**
 * A tabular classifier the visitor can steer. The model is trained once per page load from seeded
 * synthetic data; the sliders only move numbers, and every number shown comes from the weights.
 */
export function ClassifierSandbox() {
  const { t } = useI18n()
  // Training is ~600k multiply-adds, so it happens once per mount and per language-independent seed.
  const model = useMemo(() => trainClassifier(makeDataset()), [])
  const [x, setX] = useState(DEFAULT_X)
  const [threshold, setThreshold] = useState(0.5)

  const p = predict(model, x)
  const parts = contributions(model, x)
  const worst = Math.max(...parts.map((c) => Math.abs(c.part)), 1e-6)
  const stats = metricsAt(model, threshold)
  const alert = p >= threshold

  const pct = (v) => `${Math.round(v * 100)}%`
  const signed = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`

  const set = (index) => (event) => {
    const next = x.slice()
    next[index] = Number(event.target.value)
    setX(clampX(next))
  }

  return (
    <div className="lab-panel lab-tool">
      <h3 className="lab-tool-title">{t('lab.ml.title')}</h3>
      <p className="lab-tool-lede">{t('lab.ml.lede')}</p>

      <div className="lab-sliders">
        {FEATURES.map((f, i) => {
          const id = `ml-${f.id}`
          return (
            <div className="lab-slider" key={f.id}>
              <label htmlFor={id}>
                <span>{t(`lab.ml.${f.id}`)}</span>
                <span className="lab-readout">
                  {x[i].toFixed(f.decimals)} {f.unit}
                </span>
              </label>
              <input
                id={id}
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={x[i]}
                aria-valuetext={`${x[i].toFixed(f.decimals)} ${f.unit}`}
                onChange={set(i)}
              />
            </div>
          )
        })}
      </div>

      <p className="ml-risk">
        <strong>{pct(p)}</strong>
        <span>{t('lab.ml.risk')}</span>
      </p>
      <p className={`lab-state${alert ? ' is-alert' : ''}`} role="status" aria-live="polite">
        {alert ? t('lab.ml.alert') : t('lab.ml.calm')}
      </p>

      <h4 className="lab-subhead">{t('lab.ml.why')}</h4>
      <ul className="ml-contrib">
        {parts.map((c) => (
          <li key={c.id}>
            <span>{t(`lab.ml.${c.id}`)}</span>
            <span className="ml-bar" aria-hidden="true">
              <span
                className={c.part < 0 ? 'is-negative' : undefined}
                style={{ inlineSize: `${Math.max(2, (Math.abs(c.part) / worst) * 100)}%` }}
              />
            </span>
            <span className="lab-readout">{signed(c.part)}</span>
          </li>
        ))}
      </ul>

      <div className="lab-slider">
        <label htmlFor="ml-threshold">
          <span>{t('lab.ml.threshold')}</span>
          <span className="lab-readout">{threshold.toFixed(2)}</span>
        </label>
        <input
          id="ml-threshold"
          type="range"
          min={0.1}
          max={0.9}
          step={0.05}
          value={threshold}
          aria-valuetext={threshold.toFixed(2)}
          onChange={(event) => setThreshold(Number(event.target.value))}
        />
      </div>

      <p className="lab-hint">
        {t('lab.ml.metrics', {
          n: model.trainRows,
          m: model.testRows,
          acc: Math.round(stats.accuracy * 100),
          prec: stats.precision === null ? '–' : Math.round(stats.precision * 100),
          rec: stats.recall === null ? '–' : Math.round(stats.recall * 100),
        })}
      </p>
      <p className="lab-hint">{t('lab.ml.note')}</p>
    </div>
  )
}
