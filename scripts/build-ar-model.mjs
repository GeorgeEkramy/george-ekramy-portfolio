/*
 * Offline corpus build: turns a plain-text Arabic tweet dump into the tiny
 * language model the chat assistant ships with.
 *
 *   node scripts/build-ar-model.mjs [path-to-tweets.txt]
 *
 * The dump is one tweet per line, optional <TAB>OBJ|POS|NEG sentiment label at
 * the end. Nothing here runs at page load; the output (src/assistant/ar-model.json) is
 * committed so the site builds without the corpus.
 *
 * What is kept:
 *   - the 900 most frequent Arabic word forms (for franco confirmation and
 *     one-edit typo repair),
 *   - the 320 most frequent character trigrams (for "how Arabic does this
 *     look?" scoring of transliterated franco input).
 * Everything else stays out of the bundle.
 */

import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = resolve(process.argv[2] || process.env.TWEETS_FILE || 'C:/Users/hp/Downloads/Tweets.txt')
const target = resolve(import.meta.dirname, '..', 'src', 'assistant', 'ar-model.json')

const AR_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g
const AR_TATWEEL = /\u0640/g

function normalizeArabic(input) {
  return String(input)
    .replace(AR_MARKS, '')
    .replace(AR_TATWEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
}

const raw = readFileSync(source, 'utf8').replace(/^\uFEFF/, '')
const hash = createHash('sha256').update(raw).digest('hex').slice(0, 16)
const lines = raw.split(/\r?\n/).filter((line) => line.trim())

const words = new Map()
const trigrams = new Map()
let tweets = 0

for (const line of lines) {
  const text = line.replace(/\t(OBJ|POS|NEG)\s*$/, '')
  const norm = normalizeArabic(text)
  tweets++

  for (const token of norm.split(/[^\u0600-\u06FF]+/)) {
    if (token.length < 2) continue
    words.set(token, (words.get(token) || 0) + 1)
  }

  const chars = ` ${norm.replace(/[^\u0600-\u06FF]+/g, ' ').replace(/ +/g, ' ').trim()} `
  for (let i = 0; i < chars.length - 2; i++) {
    const gram = chars.slice(i, i + 3)
    if (!/[\u0600-\u06FF]/.test(gram)) continue
    trigrams.set(gram, (trigrams.get(gram) || 0) + 1)
  }
}

const top = (map, count, min) =>
  Object.fromEntries(
    [...map]
      .filter(([, n]) => n >= min)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, count),
  )

const model = {
  source: 'Tweets.txt',
  sha256: hash,
  tweets,
  words: top(words, 900, 3),
  trigrams: top(trigrams, 320, 20),
}

writeFileSync(target, `${JSON.stringify(model)}\n`, 'utf8')

const size = JSON.stringify(model).length
console.log(`tweets=${tweets} words=${Object.keys(model.words).length} trigrams=${Object.keys(model.trigrams).length} bytes=${size}`)
