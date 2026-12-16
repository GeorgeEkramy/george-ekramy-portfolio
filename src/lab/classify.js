import { gaussian, mulberry32 } from './random.js'

/**
 * A small, honest classical-ML demo: logistic regression on synthetic sensor readings.
 *
 * The data is generated from a known ground truth with label noise, so no model can be perfect and
 * the numbers are believable. Training is full-batch gradient descent on standardised features, which
 * is a few hundred epochs over 480 rows - fast enough to run while the page loads and simple enough to
 * follow in the source. Everything is seeded: the same visit sees the same weights.
 */

/** The three readings, in the order the model expects them. */
export const FEATURES = [
  { id: 'temp', min: 35, max: 105, step: 1, unit: '°C', decimals: 0 },
  { id: 'vibr', min: 0.2, max: 8, step: 0.1, unit: 'mm/s', decimals: 1 },
  { id: 'load', min: 10, max: 100, step: 1, unit: '%', decimals: 0 },
]

/** The ground truth the labels are drawn from. Not the model: the model has to find it. */
const TRUTH = { bias: -10.6, temp: 0.075, vibr: 0.85, load: 0.028 }
const NOISE = 0.55

export const DEFAULT_X = [72, 3.4, 63]

const sigmoid = (z) => 1 / (1 + Math.exp(-z))
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/** Uniformly sampled readings, labelled by the ground truth plus noise. */
export function makeDataset({ n = 600, seed = 11 } = {}) {
  const rng = mulberry32(seed)
  const rows = []
  for (let i = 0; i < n; i++) {
    const x = FEATURES.map((f) => round(f.min + rng() * (f.max - f.min), f.decimals))
    const z = TRUTH.bias + TRUTH.temp * x[0] + TRUTH.vibr * x[1] + TRUTH.load * x[2] + gaussian(rng) * NOISE
    rows.push({ x, y: rng() < sigmoid(z) ? 1 : 0 })
  }
  return rows
}

function round(v, decimals) {
  const f = 10 ** decimals
  return Math.round(v * f) / f
}

function standardise(rows) {
  const mean = FEATURES.map((_, i) => rows.reduce((s, r) => s + r.x[i], 0) / rows.length)
  const sd = FEATURES.map((_, i) => {
    const v = rows.reduce((s, r) => s + (r.x[i] - mean[i]) ** 2, 0) / rows.length
    return Math.sqrt(v) || 1
  })
  return { mean, sd }
}

const zOf = (stats, x) => x.map((v, i) => (v - stats.mean[i]) / stats.sd[i])

function logit(model, x) {
  const z = zOf(model, x)
  return model.b + z.reduce((s, v, i) => s + v * model.w[i], 0)
}

/** Probability that the machine fails within 30 days. */
export function predict(model, x) {
  return sigmoid(logit(model, x))
}

/**
 * The exact split of the logit between the features: each entry is w_i * z_i, and the entries plus
 * the bias sum to the logit. For a linear model this is the real decomposition, not an approximation.
 */
export function contributions(model, x) {
  const z = zOf(model, x)
  return FEATURES.map((f, i) => ({
    id: f.id,
    z: z[i],
    weight: model.w[i],
    part: model.w[i] * z[i],
  }))
}

const lossOf = (probs, labels) =>
  -probs.reduce((s, p, i) => s + (labels[i] ? Math.log(p) : Math.log(1 - p)), 0) / probs.length

/**
 * Trains on the first 80% of a shuffled split and reports on the rest, so "accuracy" means rows the
 * model never saw rather than rows it memorised.
 */
export function trainClassifier(rows, { epochs = 400, lr = 0.5, seed = 11, split = 0.8 } = {}) {
  const rng = mulberry32(seed)
  const order = rows.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const cut = Math.round(rows.length * split)
  const trainRows = order.slice(0, cut).map((i) => rows[i])
  const testRows = order.slice(cut).map((i) => rows[i])

  const stats = standardise(trainRows)
  const model = { mean: stats.mean, sd: stats.sd, w: FEATURES.map(() => 0), b: 0 }
  const train = trainRows.map((r) => ({ z: zOf(model, r.x), y: r.y }))
  const labels = train.map((r) => r.y)
  const n = train.length
  // The loss before the first update, so the UI can say how far training moved it.
  const probsOf = () => train.map((r) => sigmoid(model.b + r.z.reduce((s, v, i) => s + v * model.w[i], 0)))
  const startLoss = lossOf(probsOf(), labels)

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gw = FEATURES.map(() => 0)
    let gb = 0
    for (const row of train) {
      const z = row.z
      const p = sigmoid(model.b + z.reduce((s, v, i) => s + v * model.w[i], 0))
      const err = p - row.y
      gb += err
      for (let i = 0; i < gw.length; i++) gw[i] += err * z[i]
    }
    // A step on the average gradient. lr is fixed because the features are standardised.
    model.b -= (lr * gb) / n
    for (let i = 0; i < model.w.length; i++) model.w[i] -= (lr * gw[i]) / n
  }

  model.test = testRows.map((r) => ({ y: r.y, p: predict(model, r.x) }))
  model.trainRows = n
  model.testRows = testRows.length
  model.startLoss = startLoss
  model.trainLoss = lossOf(probsOf(), labels)
  model.testLoss = lossOf(model.test.map((r) => r.p), model.test.map((r) => r.y))
  model.epochs = epochs
  return model
}

/** Precision, recall and accuracy on the held-out rows, at a threshold the visitor controls. */
export function metricsAt(model, threshold = 0.5) {
  let tp = 0
  let fp = 0
  let tn = 0
  let fn = 0
  for (const row of model.test) {
    const hit = row.p >= threshold
    if (hit && row.y) tp++
    else if (hit && !row.y) fp++
    else if (!hit && !row.y) tn++
    else fn++
  }
  const precision = tp + fp ? tp / (tp + fp) : null
  const recall = tp + fn ? tp / (tp + fn) : null
  return { tp, fp, tn, fn, precision, recall, accuracy: (tp + tn) / model.test.length }
}

/** Feature values clamped into the sliders' ranges, so a stray value cannot leave the chart. */
export function clampX(x) {
  return x.map((v, i) => clamp(v, FEATURES[i].min, FEATURES[i].max))
}
