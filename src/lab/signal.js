/**
 * Drift watch: a simulated sensor stream and a causal z-score detector.
 *
 * The detector only ever looks backwards. Each sample is compared with the mean and standard
 * deviation of the previous `window` samples, so an alarm is raised by the present, never by the
 * future, and a sustained step in the signal re-centres the detector after one window instead of
 * alarming forever. That behaviour is the point of the demo, so it is tested rather than assumed.
 */
import { gaussian, mulberry32 } from './random.js'

/** A quiet signal plus an optional step change and a short spike at the moment of the fault. */
export function makeSeries({ n = 240, seed = 3, faultAt = null, shift = 5.2, spike = 7 } = {}) {
  const rng = mulberry32(seed)
  const out = []
  for (let i = 0; i < n; i++) {
    const seasonal = 2.2 * Math.sin((i / 48) * Math.PI * 2)
    let value = 12 + seasonal + gaussian(rng) * 0.55
    if (faultAt != null && i >= faultAt) value += shift
    if (faultAt != null && i >= faultAt && i < faultAt + 3) value += spike
    out.push({ i, value })
  }
  return out
}

/**
 * Mean and standard deviation of `values` (population form, the window is the whole past).
 */
export function moments(values) {
  if (!values.length) return { mean: 0, sd: 0 }
  let sum = 0
  for (const v of values) sum += v
  const mean = sum / values.length
  let squares = 0
  for (const v of values) squares += (v - mean) ** 2
  return { mean, sd: Math.sqrt(squares / values.length) }
}

/**
 * Causal detection. Sample i is judged against samples i-window .. i-1 only.
 *
 * @returns {{ flags: boolean[], z: number[], alarms: number[] }}
 */
export function detect(series, { window = 24, threshold = 4 } = {}) {
  const flags = new Array(series.length).fill(false)
  const z = new Array(series.length).fill(0)
  const alarms = []
  for (let i = 0; i < series.length; i++) {
    if (i < window) continue
    const history = series.slice(i - window, i).map((point) => point.value)
    const { mean, sd } = moments(history)
    if (sd < 1e-6) continue
    const score = (series[i].value - mean) / sd
    z[i] = score
    if (Math.abs(score) >= threshold) {
      flags[i] = true
      alarms.push(i)
    }
  }
  return { flags, z, alarms }
}

/** Group consecutive alarm indices into episodes, so a step counts once, not once per sample. */
export function episodes(alarms) {
  const out = []
  for (const index of alarms) {
    const last = out[out.length - 1]
    if (last && index === last.end + 1) {
      last.end = index
      last.length += 1
    } else out.push({ start: index, end: index, length: 1 })
  }
  return out
}
