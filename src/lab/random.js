/**
 * A seeded random number generator.
 *
 * The lab tools must look the same on every visit and every machine, so nothing here calls
 * Math.random: a demo that reshuffles itself cannot be described in a screenshot or tested.
 */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Standard normal, Box-Muller, from a uniform generator. */
export function gaussian(rng) {
  const u = Math.max(rng(), 1e-9)
  const v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
