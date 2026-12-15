/*
 * Tiny on-device language identifier + Arabic typo repair.
 *
 * Trained offline from an Egyptian Arabic tweet dump (scripts/build-ar-model.mjs):
 *   - top word forms -> confirm a franco transliteration really is Arabic,
 *   - top character trigrams -> score how Arabic a string looks.
 * No model file is loaded over the network; src/ar-model.json is bundled.
 *
 * detectLanguage() only labels the visitor's message (for `lang`, `dir` and
 * matching). The assistant always answers in the language chosen for the site.
 */

import model from './ar-model.json'
import { francoToArabic, normalizeArabic, normalizeText, trigramScore } from './nlp.js'

const AR_CHAR = /[\u0600-\u06FF]/
const LATIN_CHAR = /[A-Za-z\u00C0-\u024F]/
const FRANCO_MARK = /[234578]/
const WORDS = model.words
const WORD_LIST = Object.keys(WORDS)
const TRI = model.trigrams
const TRI_TOTAL = Object.values(TRI).reduce((a, b) => a + b, 0)
const TRI_VOCAB = Object.keys(TRI).length

/** Egyptian chat spellings that carry no digit but are unmistakably franco. */
const FRANCO_WORDS = new Set(
  'ana enta enti howa heya ehna ento mesh msh fe fi law keda kda bas awi 3ashan ashan shokran yalla khalas 5alas 3ala ala leh eh aih yani ma3 m3 da di dol tany tani zay zayy a3raf a3rf a3ml 3amal a7eb a7b 3andy 3ndy yensab afdal mohem mashy mashi sa7 sah kwayes gamed 3ayez 3ayza m4ro3 mashro3 m4aree3 masharee3 sho8l shoghl 5ebra maharat ta3leem tawasol seera mota7 forsa fein makan loghat shahada shahadat derasa gam3a momken ezay ezzay rakm'.split(
    ' ',
  ),
)

const GERMAN = new Set(
  'ich du er sie es wir ihr mich mir dich dir uns euch mein meine dein deine ist sind und oder nicht kein keine kann kannst konnten wurde werden wird bitte danke hallo wie wo wer was warum welche welcher welches fur uber mit von zu im am auf aus bei zum zur hast haben hat gibt erfahrung projekte fahigkeiten kenntnisse kontakt ausbildung studium beruf empfehl passend spricht'.split(
    ' ',
  ),
)
const FRENCH = new Set(
  'bonjour merci salut quel quelle quels quelles comment pourquoi projet projets experience competences contact disponible stage parle parle-t-il cv avec pour vous votre est sont dans les des une'.split(
    ' ',
  ),
)
const SPANISH = new Set(
  'hola gracias proyecto proyectos experiencia habilidades contacto disponible donde como que cuales hablar esta habla con para su sus una'.split(
    ' ',
  ),
)

/** Average log-probability per trigram under the tweet-trained character model. */
export function arabicLikeness(input) {
  const norm = ` ${normalizeArabic(String(input))
    .replace(/[^\u0600-\u06FF]+/g, ' ')
    .replace(/ +/g, ' ')
    .trim()} `
  let sum = 0
  let seen = 0
  for (let i = 0; i < norm.length - 2; i++) {
    const gram = norm.slice(i, i + 3)
    if (!AR_CHAR.test(gram)) continue
    seen++
    sum += Math.log(((TRI[gram] || 0) + 0.5) / (TRI_TOTAL + 0.5 * (TRI_VOCAB + 1)))
  }
  return seen ? sum / seen : -Infinity
}

/** Franco evidence: tokens that carry a chat digit/pronunciation and land on a known word. */
export function francoEvidence(input) {
  const tokens = String(input)
    .toLowerCase()
    .split(/[^a-z0-9'`]+/)
    .filter((t) => t && /[a-z]/.test(t))
  let marked = 0
  let known = 0
  let hits = 0
  for (const token of tokens) {
    const digit = token.length >= 3 && FRANCO_MARK.test(token)
    const word = FRANCO_WORDS.has(token)
    if (digit) marked++
    if (word) known++
    if (digit || token.includes('3')) {
      const arabic = francoToArabic(token)
      if (WORDS[arabic]) hits++
    }
  }
  return { tokens: tokens.length, marked, known, hits }
}

/**
 * Language of a visitor's message.
 * Returns a BCP-47 tag for the `lang` attribute and whether it reads RTL.
 */
export function detectLanguage(input) {
  const text = String(input || '')
  const arabic = (text.match(/[\u0600-\u06FF]/g) || []).length
  const latin = (text.match(/[\u00C0-\u024F]/g) || []).length + (text.match(/[A-Za-z]/g) || []).length
  const letters = arabic + latin
  if (!letters) return { code: 'und', tag: 'und', dir: 'ltr' }

  if (arabic / letters >= 0.6) return { code: 'ar', tag: 'ar', dir: 'rtl' }

  const lower = normalizeText(text)
    .split(/[^a-z0-9\u00C0-\u024F']+/)
    .filter(Boolean)
  const words = new Set(lower)
  const count = (set) => lower.reduce((n, w) => n + (set.has(w) ? 1 : 0), 0)

  const franco = francoEvidence(text)
  if (franco.marked + franco.known > 0) {
    const evidence = franco.marked + franco.known
    const ratio = franco.tokens ? evidence / franco.tokens : 0
    if (franco.hits > 0 || (franco.tokens > 1 && ratio >= 0.34) || (franco.tokens === 1 && franco.marked > 0)) {
      // A single digit-bearing token ("3d") is a weak signal unless it converts to a real word.
      if (franco.tokens > 1 || franco.hits > 0) return { code: 'arz-latn', tag: 'arz-Latn', dir: 'ltr' }
    }
  }

  if (/[äöüß]/i.test(text)) return { code: 'de', tag: 'de', dir: 'ltr' }
  if (count(GERMAN) >= 2) return { code: 'de', tag: 'de', dir: 'ltr' }
  if (count(FRENCH) >= 2) return { code: 'fr', tag: 'fr', dir: 'ltr' }
  if (count(SPANISH) >= 2) return { code: 'es', tag: 'es', dir: 'ltr' }

  if (words.size) return { code: 'en', tag: 'en', dir: 'ltr' }
  return { code: 'und', tag: 'und', dir: 'ltr' }
}

/**
 * One-edit repair for an Arabic token: the closest common corpus word, if the
 * shapes agree. Unknown or Latin tokens come back unchanged.
 */
export function repairArabic(token) {
  const norm = normalizeArabic(String(token))
  if (!AR_CHAR.test(norm) || WORDS[norm]) return norm
  if (norm.length < 3) return norm
  let best = norm
  let bestScore = 0
  for (const word of WORD_LIST) {
    if (word.length < norm.length - 1 || word.length > norm.length + 1) continue
    if (word[0] !== norm[0]) continue
    const score = trigramScore(norm, word)
    if (score > bestScore) {
      bestScore = score
      best = word
    }
  }
  return bestScore >= 0.62 ? best : norm
}

export const ARABIC_MODEL = { tweets: model.tweets, sha256: model.sha256, words: WORD_LIST.length }
