/**
 * A two-layer binary classifier, written out by hand.
 *
 * Two inputs, one tanh hidden layer, one sigmoid output, binary cross-entropy, full-batch
 * gradient descent. It exists so the page can show what backpropagation does rather than
 * calling a library that hides it: the weights are a few hundred numbers, the forward pass is
 * four lines, and the training loop is the derivative written down.
 */
import { gaussian, mulberry32 } from './random.js'

/** Sigmoid, clamped so exp() cannot overflow on a confident wrong answer. */
const sigmoid = (z) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))))

/** Weights for a 2 -> hidden -> 1 network. Xavier on the input layer keeps tanh out of saturation. */
export function makeNet({ hidden = 8, seed = 7 } = {}) {
  const rng = mulberry32(seed)
  const scale = Math.sqrt(2 / 2)
  const w1 = new Float64Array(hidden * 2)
  const b1 = new Float64Array(hidden)
  const w2 = new Float64Array(hidden)
  for (let i = 0; i < w1.length; i++) w1[i] = gaussian(rng) * scale
  for (let i = 0; i < hidden; i++) b1[i] = gaussian(rng) * 0.1
  for (let i = 0; i < hidden; i++) w2[i] = gaussian(rng) * scale
  let b2 = gaussian(rng) * 0.1
  return { hidden, w1, b1, w2, get b2() { return b2 }, set b2(v) { b2 = v } }
}

/** Forward pass for one point in [-1, 1]^2. Returns the hidden activations and the probability. */
export function forward(net, x, y) {
  const { hidden, w1, b1, w2 } = net
  const a1 = new Float64Array(hidden)
  let z2 = net.b2
  for (let h = 0; h < hidden; h++) {
    const z = w1[h * 2] * x + w1[h * 2 + 1] * y + b1[h]
    const a = Math.tanh(z)
    a1[h] = a
    z2 += w2[h] * a
  }
  return { a1, p: sigmoid(z2) }
}

export const predict = (net, x, y) => forward(net, x, y).p

/** Mean binary cross-entropy over the points, with the log clamped at 1e-9. */
export function loss(net, points) {
  if (!points.length) return 0
  let sum = 0
  for (const { x, y, label } of points) {
    const p = Math.min(1 - 1e-9, Math.max(1e-9, predict(net, x, y)))
    sum -= label ? Math.log(p) : Math.log(1 - p)
  }
  return sum / points.length
}

/** Share of points on the correct side of 0.5. */
export function accuracy(net, points) {
  if (!points.length) return 0
  let hits = 0
  for (const { x, y, label } of points) if ((predict(net, x, y) >= 0.5 ? 1 : 0) === label) hits++
  return hits / points.length
}

/**
 * One full-batch gradient step. Mutates the network and returns the loss before the update, so
 * the caller can plot it without a second pass.
 */
export function trainStep(net, points, lr = 0.5) {
  const { hidden, w1, b1, w2 } = net
  const gw1 = new Float64Array(w1.length)
  const gb1 = new Float64Array(hidden)
  const gw2 = new Float64Array(hidden)
  let gb2 = 0
  let total = 0
  const n = points.length || 1

  for (const { x, y, label } of points) {
    const { a1, p } = forward(net, x, y)
    const pSafe = Math.min(1 - 1e-9, Math.max(1e-9, p))
    total -= label ? Math.log(pSafe) : Math.log(1 - pSafe)
    const dz2 = p - label
    gb2 += dz2
    for (let h = 0; h < hidden; h++) {
      gw2[h] += dz2 * a1[h]
      const dz1 = dz2 * w2[h] * (1 - a1[h] * a1[h])
      gw1[h * 2] += dz1 * x
      gw1[h * 2 + 1] += dz1 * y
      gb1[h] += dz1
    }
  }

  for (let i = 0; i < w1.length; i++) w1[i] -= (lr * gw1[i]) / n
  for (let h = 0; h < hidden; h++) {
    b1[h] -= (lr * gb1[h]) / n
    w2[h] -= (lr * gw2[h]) / n
  }
  net.b2 -= (lr * gb2) / n
  return total / n
}

/** Run `steps` full-batch updates; returns the final loss. Used by tests and by the calm-mode path. */
export function train(net, points, { steps = 400, lr = 0.5 } = {}) {
  let last = loss(net, points)
  for (let i = 0; i < steps; i++) last = trainStep(net, points, lr)
  return last
}

/* ------------------------------- point presets ------------------------------- */

/** Deterministic presets, all inside [-1, 1]^2. */
export const PRESETS = ['xor', 'circle', 'spiral']

export function presetPoints(name, seed = 11) {
  const rng = mulberry32(seed)
  const jitter = (amount) => (rng() - 0.5) * amount
  const out = []
  if (name === 'circle') {
    for (let i = 0; i < 60; i++) {
      const angle = rng() * Math.PI * 2
      const inner = rng() < 0.5
      const r = inner ? 0.28 + rng() * 0.12 : 0.66 + rng() * 0.22
      out.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r, label: inner ? 0 : 1 })
    }
    return out
  }
  if (name === 'spiral') {
    for (let i = 0; i < 56; i++) {
      const t = i / 56
      const angle = t * 4.2
      const r = 0.08 + t * 0.82
      const side = i % 2
      out.push({
        x: Math.cos(angle + side * Math.PI) * r + jitter(0.05),
        y: Math.sin(angle + side * Math.PI) * r + jitter(0.05),
        label: side,
      })
    }
    return out
  }
  for (const [x, y] of [
    [-0.6, -0.6],
    [-0.6, 0.6],
    [0.6, -0.6],
    [0.6, 0.6],
  ]) {
    const label = x * y > 0 ? 1 : 0
    for (let i = 0; i < 10; i++) {
      out.push({ x: x + jitter(0.34), y: y + jitter(0.34), label })
    }
  }
  return out
}
