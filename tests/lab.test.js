import fs from 'node:fs'
import path from 'node:path'
import { analyze, buildCorpus, contentTerms, SAMPLE_JD } from '../src/lab/match.js'
import { accuracy, loss, makeNet, PRESETS, presetPoints, train, trainStep } from '../src/lab/neural.js'
import { detect, episodes, makeSeries } from '../src/lab/signal.js'
import { clampX, contributions, DEFAULT_X, FEATURES, makeDataset, metricsAt, predict, trainClassifier } from '../src/lab/classify.js'
import { mulberry32 } from '../src/lab/random.js'
import { average, bestOf, encode, episode, makeEnv, makeQ, MAX_STEPS, STATES, step, train as trainQ } from '../src/lab/rl.js'
import en from '../src/locales/en.json'

const t = (key, vars) => {
  let text = en[key] ?? key
  if (vars) for (const name of Object.keys(vars)) text = text.split(`{${name}}`).join(vars[name])
  return text
}
const docs = buildCorpus(t)
const root = path.resolve(__dirname, '..')

describe('role fit check', () => {
  it('builds one citable document per project, role, school, skill group and certificate', () => {
    expect(docs.length).toBe(1 + 3 + 2 + 12 + 4 + 7)
    const hrefs = new Set(docs.map((doc) => doc.href))
    for (const href of hrefs) expect(['#home', '#experience', '#education', '#projects', '#skills', '#credentials']).toContain(href)
    for (const id of ['exp-acud', 'edu-bsc', 'proj-visualizer', 'skill-ai']) {
      expect(docs.some((doc) => doc.id === id), id).toBe(true)
    }
  })

  it('scores the sample advert in a believable band, with evidence and honest gaps', () => {
    const result = analyze(SAMPLE_JD, docs)
    expect(result.status).toBe('ok')
    expect(result.score).toBeGreaterThan(40)
    expect(result.score).toBeLessThan(90)
    expect(result.matched.length).toBeGreaterThanOrEqual(3)
    expect(result.matched.length).toBeLessThanOrEqual(4)
    expect(result.matched.map((doc) => doc.weight)).toEqual([...result.matched.map((doc) => doc.weight)].sort((a, b) => b - a))
    for (const doc of result.matched) expect(doc.terms.length).toBeGreaterThan(0)
    expect(result.gaps).toContain('kubernetes')
    expect(result.gaps).not.toContain('python')
  })

  it('ignores repetition, so a keyword cannot be stuffed', () => {
    const once = analyze('python scikit learn tensorflow supervised', docs)
    const thrice = analyze('python python python scikit scikit learn tensorflow supervised', docs)
    expect(thrice.score).toBe(once.score)
    expect(thrice.compared).toBe(once.compared)
  })

  it('rejects input without enough to compare', () => {
    expect(analyze('', docs).status).toBe('short')
    expect(analyze('hire me', docs).status).toBe('short')
    expect(analyze('a an the of', docs).status).toBe('short')
  })

  it('drops job-advert filler and years from the compared terms', () => {
    const terms = contentTerms('We are looking for a great team player with 3 years of experience and strong Python').map((x) => x.term)
    expect(terms).toContain('python')
    expect(terms).not.toContain('team')
    expect(terms).not.toContain('experience')
    expect(terms.some((term) => /^\d+$/.test(term))).toBe(false)
  })

  it('never reaches the network, and ships no model file', () => {
    const dir = path.join(root, 'src/lab')
    for (const file of fs.readdirSync(dir)) {
      const source = fs.readFileSync(path.join(dir, file), 'utf8')
      expect(source, file).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import\s*\(/)
    }
    const entries = fs.readdirSync(dir)
    expect(entries.some((file) => /\.(onnx|bin|safetensors|gguf|wasm)$/.test(file))).toBe(false)
  })
})

describe('neural playground', () => {
  it('learns XOR with plain backpropagation, without a library', () => {
    const net = makeNet({ seed: 7 })
    const points = presetPoints('xor')
    const before = loss(net, points)
    const after = train(net, points, { steps: 900, lr: 0.5 })
    expect(after).toBeLessThan(before / 10)
    expect(after).toBeLessThan(0.05)
    expect(accuracy(net, points)).toBeGreaterThanOrEqual(0.95)
  })

  it('is deterministic: the same seed gives the same weights and the same loss', () => {
    const a = makeNet({ seed: 3 })
    const b = makeNet({ seed: 3 })
    const points = presetPoints('circle')
    expect([...a.w1]).toEqual([...b.w1])
    trainStep(a, points, 0.5)
    trainStep(b, points, 0.5)
    expect(loss(a, points)).toBe(loss(b, points))
  })

  it('offers three presets, inside the unit square, with both classes present', () => {
    expect(PRESETS).toEqual(['xor', 'circle', 'spiral'])
    for (const name of PRESETS) {
      const points = presetPoints(name)
      expect(points.length).toBeGreaterThan(20)
      for (const point of points) {
        expect(Math.abs(point.x)).toBeLessThanOrEqual(1)
        expect(Math.abs(point.y)).toBeLessThanOrEqual(1)
        expect([0, 1]).toContain(point.label)
      }
      expect(new Set(points.map((point) => point.label)).size).toBe(2)
    }
  })

  it('moves the loss down on every full-batch step at a sane learning rate', () => {
    const net = makeNet({ seed: 11 })
    const points = presetPoints('xor')
    for (let i = 0; i < 25; i++) {
      const before = loss(net, points)
      const reported = trainStep(net, points, 0.5)
      expect(reported).toBeCloseTo(before, 6) // the step reports the loss it just descended from
      expect(loss(net, points)).toBeLessThanOrEqual(before)
    }
    expect(loss(net, points)).toBeLessThan(0.5)
  })
})

describe('drift watch', () => {
  it('says nothing on a quiet stream at four sigma', () => {
    const quiet = makeSeries({ seed: 3 })
    expect(detect(quiet, { threshold: 4 }).alarms).toEqual([])
  })

  it('alarms on the sample where the fault starts, not before', () => {
    const fault = makeSeries({ seed: 3, faultAt: 160 })
    const result = detect(fault, { threshold: 4 })
    expect(result.alarms.length).toBeGreaterThan(0)
    expect(Math.min(...result.alarms)).toBe(160)
  })

  it('is causal: the past cannot be changed by the future', () => {
    const series = makeSeries({ seed: 9 })
    const tampered = series.map((point, i) => (i >= 200 ? { ...point, value: point.value + 40 } : point))
    const a = detect(series, { threshold: 4 })
    const b = detect(tampered, { threshold: 4 })
    for (let i = 0; i < 200; i++) {
      expect(b.flags[i]).toBe(a.flags[i])
      expect(b.z[i]).toBeCloseTo(a.z[i], 12)
    }
  })

  it('groups a run of alarms into one episode', () => {
    expect(episodes([5, 6, 7, 12])).toEqual([
      { start: 5, end: 7, length: 3 },
      { start: 12, end: 12, length: 1 },
    ])
    expect(episodes([])).toEqual([])
  })

  it('re-centres after one window instead of alarming forever', () => {
    const result = detect(makeSeries({ seed: 3, faultAt: 160 }), { threshold: 4 })
    expect(Math.max(...result.alarms)).toBeLessThan(160 + 24)
  })
})

describe('classifier sandbox', () => {
  const rows = makeDataset()
  const model = trainClassifier(rows)

  it('draws the same believable dataset from the same seed', () => {
    expect(makeDataset()).toEqual(rows)
    expect(rows).toHaveLength(600)
    const positives = rows.filter((r) => r.y).length
    expect(positives / rows.length).toBeGreaterThan(0.3)
    expect(positives / rows.length).toBeLessThan(0.65)
    for (const row of rows) {
      row.x.forEach((v, i) => {
        expect(v).toBeGreaterThanOrEqual(FEATURES[i].min)
        expect(v).toBeLessThanOrEqual(FEATURES[i].max)
      })
      expect([0, 1]).toContain(row.y)
    }
  })

  it('learns a real relationship and reports it on rows it never saw', () => {
    expect(model.trainRows).toBe(480)
    expect(model.testRows).toBe(120)
    expect(model.testLoss).toBeLessThan(model.startLoss * 0.7)
    for (const w of model.w) expect(w).toBeGreaterThan(0)
    const acc = metricsAt(model, 0.5).accuracy
    expect(acc).toBeGreaterThan(0.75)
    expect(acc).toBeLessThan(0.95)
  })

  it('splits the answer exactly between its three readings', () => {
    const parts = contributions(model, DEFAULT_X).reduce((s, c) => s + c.part, 0)
    const p = predict(model, DEFAULT_X)
    const logit = Math.log(p / (1 - p))
    expect(Math.abs(logit - (model.b + parts))).toBeLessThan(1e-9)
    expect(contributions(model, DEFAULT_X)).toHaveLength(3)
  })

  it('moves with the sensor it is told about, in one direction', () => {
    expect(predict(model, [105, 3.4, 63])).toBeGreaterThan(predict(model, [35, 3.4, 63]))
    expect(predict(model, [72, 7.5, 63])).toBeGreaterThan(predict(model, [72, 0.5, 63]))
    expect(predict(model, [72, 3.4, 95])).toBeGreaterThan(predict(model, [72, 3.4, 15]))
    expect(clampX([0, 99, -5])).toEqual([35, 8, 10])
  })

  it('trades recall for precision when the threshold rises', () => {
    const low = metricsAt(model, 0.3)
    const high = metricsAt(model, 0.9)
    expect(high.recall).toBeLessThan(low.recall)
    expect(high.precision).toBeGreaterThan(low.precision)
    expect(low.tp + low.fp + low.tn + low.fn).toBe(120)
  })
})

describe('cart-pole reinforcement learning', () => {
  it('steps the standard cart-pole physics', () => {
    const env = makeEnv(mulberry32(1))
    env.state = [0, 0, 0, 0]
    const { dead } = step(env, 1)
    expect(dead).toBe(false)
    // A rightward push speeds the cart up and starts the pole tipping left.
    expect(env.state[1]).toBeGreaterThan(0)
    expect(env.state[3]).toBeLessThan(0)
    expect(env.steps).toBe(1)
    step(env, 1)
    expect(env.state[2]).toBeLessThan(0)
    env.state = [0, 0, 0.4, 0]
    expect(step(env, 0).dead).toBe(true)
  })

  it('folds every state into a table of 120 inspectable pairs', () => {
    expect(STATES).toBe(120)
    expect(makeQ()).toHaveLength(240)
    const seen = new Set()
    for (let angle = -0.25; angle <= 0.25; angle += 0.01) {
      for (const cartSpeed of [-0.75, 0, 0.75]) {
        for (const poleSpeed of [-2, -0.75, 0, 0.75, 2]) {
          const code = encode([0, cartSpeed, angle, poleSpeed])
          expect(code).toBeGreaterThanOrEqual(0)
          expect(code).toBeLessThan(STATES)
          seen.add(code)
        }
      }
    }
    // The grid covers the whole space: 8 angles x 5 pole speeds x 3 cart speeds.
    expect(seen.size).toBe(STATES)
  })

  it('trains a greedy policy that keeps the pole up', () => {
    const q = makeQ()
    const { runs } = trainQ(q, 300, { seed: 3 })
    expect(runs).toHaveLength(300)
    expect(average(runs)).toBeGreaterThan(50)
    expect(bestOf(runs)).toBe(MAX_STEPS)
    const rng = mulberry32(1234)
    const evals = Array.from({ length: 8 }, () => episode(q, rng, { learn: false }).steps)
    expect(Math.min(...evals)).toBe(MAX_STEPS)
  })

  it('is deterministic for a seed and only reads the table when told to', () => {
    const a = makeQ()
    const b = makeQ()
    const runsA = trainQ(a, 40, { seed: 9 }).runs
    const runsB = trainQ(b, 40, { seed: 9 }).runs
    expect(runsA).toEqual(runsB)
    expect(a).toEqual(b)
    const frozen = a.slice()
    episode(a, mulberry32(2), { learn: false })
    expect(a).toEqual(frozen)
  })

  it('flags an episode that hits the step limit as done, not dead', () => {
    const env = makeEnv(mulberry32(4))
    env.steps = MAX_STEPS - 1
    const { dead, done } = step(env, 0)
    expect(done).toBe(true)
    expect(dead).toBe(false)
  })
})

