import { mulberry32 } from './random.js'

/**
 * Cart-pole with tabular Q-learning, in plain JavaScript.
 *
 * The physics is the standard Gym cart-pole: a pole on a cart, a push of +/-10 N fifty times a second,
 * and an episode that ends at 12 degrees or 2.4 metres. The learning is a 120-state table (the cart's
 * position is ignored, the speeds and the angle are bucketed), which is small enough to train in the
 * tab in a few milliseconds and small enough to inspect: `makeQ()` returns 240 numbers and
 * nothing is hidden behind a library.
 */

export const PHYS = {
  gravity: 9.8,
  massCart: 1,
  massPole: 0.1,
  length: 0.5,
  force: 10,
  tau: 0.02,
  xLimit: 2.4,
  thetaLimit: 0.2095,
}

export const MAX_STEPS = 400

/** The state is an array: cart position, cart speed, pole angle, pole speed. */
export function makeEnv(rng) {
  return { rng, state: [0, 0, 0, 0].map(() => (rng() - 0.5) * 0.1), steps: 0 }
}

/**
 * One physics step. Returns `{ dead, done }`: `dead` means the pole fell or the cart left the track,
 * `done` means the episode is over either way (including the step limit).
 */
export function step(env, action) {
  const [x, xdot, theta, thetadot] = env.state
  const force = action === 1 ? PHYS.force : -PHYS.force
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const total = PHYS.massCart + PHYS.massPole
  const poleMassLength = PHYS.massPole * PHYS.length
  const temp = (force + poleMassLength * thetadot * thetadot * sin) / total
  const thetaacc =
    (PHYS.gravity * sin - cos * temp) / (PHYS.length * (4 / 3 - (PHYS.massPole * cos * cos) / total))
  const xacc = temp - (poleMassLength * thetaacc * cos) / total
  env.state = [
    x + PHYS.tau * xdot,
    xdot + PHYS.tau * xacc,
    theta + PHYS.tau * thetadot,
    thetadot + PHYS.tau * thetaacc,
  ]
  env.steps++
  const dead = Math.abs(env.state[0]) > PHYS.xLimit || Math.abs(env.state[2]) > PHYS.thetaLimit
  return { dead, done: dead || env.steps >= MAX_STEPS }
}

/** Bucket edges. Chosen by training each candidate offline and comparing held-out survival. */
const ANGLE_EDGES = [-0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15]
const POLE_SPEED_EDGES = [-1, -0.5, 0.5, 1]
const CART_SPEED_EDGES = [-0.5, 0.5]

const bucket = (v, edges) => {
  for (let i = 0; i < edges.length; i++) if (v < edges[i]) return i
  return edges.length
}

const ANGLE_BINS = ANGLE_EDGES.length + 1
const POLE_SPEED_BINS = POLE_SPEED_EDGES.length + 1
const CART_SPEED_BINS = CART_SPEED_EDGES.length + 1

/** The number of buckets: 8 angles x 5 pole speeds x 3 cart speeds. */
export const STATES = ANGLE_BINS * POLE_SPEED_BINS * CART_SPEED_BINS

/** The three speeds and the angle folded into one index. */
export function encode(state) {
  return (
    (bucket(state[2], ANGLE_EDGES) * POLE_SPEED_BINS + bucket(state[3], POLE_SPEED_EDGES)) *
      CART_SPEED_BINS +
    bucket(state[1], CART_SPEED_EDGES)
  )
}

export function makeQ() {
  return new Float64Array(STATES * 2)
}

export function act(q, state, epsilon, rng) {
  if (epsilon > 0 && rng() < epsilon) return rng() < 0.5 ? 0 : 1
  const i = encode(state) * 2
  return q[i] >= q[i + 1] ? 0 : 1
}

/**
 * One episode. With `learn` the table is updated online (Q-learning, no eligibility traces); without
 * it the table is only read, which is how the showpiece run and the tests evaluate the policy.
 */
export function episode(q, rng, { epsilon = 0, alpha = 0.15, gamma = 0.99, learn = true } = {}) {
  const env = makeEnv(rng)
  for (;;) {
    const s = encode(env.state)
    const a = act(q, env.state, epsilon, rng)
    const { dead, done } = step(env, a)
    const reward = dead ? 0 : 1
    if (learn) {
      const next = encode(env.state)
      const best = done ? 0 : Math.max(q[next * 2], q[next * 2 + 1])
      const i = s * 2 + a
      q[i] += alpha * (reward + gamma * best - q[i])
    }
    if (done) break
  }
  return { steps: env.steps, state: env.state }
}

/**
 * Trains `count` episodes, decaying exploration towards `floor`. Callers thread `epsilon` back in, so
 * a visitor who presses Train four times keeps the exploration schedule rather than restarting it.
 */
export function train(
  q,
  count,
  { seed = 3, epsilon = 1, alpha = 0.15, gamma = 0.99, decay = 0.995, floor = 0.05 } = {},
) {
  const rng = mulberry32(seed)
  const runs = []
  let e = epsilon
  for (let i = 0; i < count; i++) {
    runs.push(episode(q, rng, { epsilon: e, alpha, gamma }).steps)
    e = Math.max(floor, e * decay)
  }
  return { runs, epsilon: e }
}

/** Mean of the last `window` runs, a steadier number than one lucky episode. */
export function average(runs, window = 50) {
  const tail = runs.slice(-window)
  if (!tail.length) return 0
  return tail.reduce((s, v) => s + v, 0) / tail.length
}

/** The best score in a list of runs. */
export function bestOf(runs) {
  return runs.reduce((m, v) => Math.max(m, v), 0)
}
