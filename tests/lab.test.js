import fs from 'node:fs'
import path from 'node:path'
import { analyze, buildCorpus, contentTerms, SAMPLE_JD } from '../src/lab/match.js'
import { accuracy, loss, makeNet, PRESETS, presetPoints, train, trainStep } from '../src/lab/neural.js'
import { detect, episodes, makeSeries } from '../src/lab/signal.js'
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
    expect(docs.length).toBe(1 + 3 + 2 + 5 + 4 + 7)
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
