/*
 * Small, dependency-free NLP helpers for the on-device assistant.
 *
 * No model files, no network, no GPU. The "understanding" is:
 *   - Unicode folding: Latin diacritics, German umlauts, Arabic diacritics and letter variants.
 *   - Franco-Arabic (Egyptian chat alphabet) expansion: the digits people actually use in Egypt
 *     (2 ء, 3 ع, 4 ش, 5 خ, 7 ح, 8 غ) plus the letter alternatives 3' / sh / kh / gh / aa.
 *     There is no 6, 9 or 0 in this alphabet.
 *   - Character-trigram similarity for fuzzy phrasing.
 *   - TF-IDF vectors with cosine similarity for the project recommender.
 *
 * Everything here is pure (no DOM), so it is unit-tested directly.
 */

const AR_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g
const AR_TATWEEL = /\u0640/g
const HAS_ARABIC = /[\u0600-\u06FF]/

/** Latin folding: case, diacritics, ß, Nordic vowels. */
export function foldLatin(input) {
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/ı/g, 'i')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
}

/** Arabic folding: remove tashkeel/tatweel, unify alef/ya/ta-marbuta/hamza. */
export function normalizeArabic(input) {
  return String(input)
    .replace(AR_MARKS, '')
    .replace(AR_TATWEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
}

export function normalizeText(input) {
  if (input == null) return ''
  const s = foldLatin(String(input).replace(/[\u2018\u2019\u201B\u02BC]/g, "'"))
  // foldLatin lowercases the whole string and strips Latin accents; Arabic keeps its letters.
  return HAS_ARABIC.test(s) ? normalizeArabic(s) : s
}

/* -------------------------- Arabic word families -------------------------- */

const AR_ARTICLE = /^(وال|بال|كال|فال|لل|ال)/
const AR_ENDING = /(ها|هم|هن|كم|كن|نا|ات|ون|ين|ك|ي|ه)$/

/**
 * A rough Arabic stem: the article off the front, the possessive or plural off the back.
 *
 * Arabic writes what English separates with spaces, so "اهتماماتك" (your interests) and
 * "الاهتمامات" (the interests) are the same word to a reader and two words to a matcher.
 * Folding both ends makes a topic reachable in the language the site is native in, without
 * listing every form a visitor might type. It is deliberately conservative: a stem shorter
 * than three letters is left alone, so short words cannot collapse into each other.
 */
export function stemArabic(word) {
  let s = String(word)
  for (let pass = 0; pass < 4; pass++) {
    const before = s
    const article = s.match(AR_ARTICLE)
    if (article && s.length - article[0].length >= 3) s = s.slice(article[0].length)
    const ending = s.match(AR_ENDING)
    if (ending && s.length - ending[0].length >= 3) s = s.slice(0, -ending[0].length)
    if (s === before) break
  }
  return s
}

/* ---------------------------- Egyptian franco ----------------------------- */
const DIGIT_TO_ARABIC = { 2: 'ء', 3: 'ع', 4: 'ش', 5: 'خ', 7: 'ح', 8: 'غ' }

/* Egyptian chat also writes Arabic with Latin letters between the digits:
   "3ayez" (عايز), "m4ro3" (مشروع), "sho8l" (شغل). Vowels are folded to the
   long vowel they stand in for, and "e" is the usual short-vowel filler. */
const LETTER_TO_ARABIC = {
  b: 'ب', t: 'ت', j: 'ج', d: 'د', r: 'ر', z: 'ز', s: 'س', f: 'ف', q: 'ق', k: 'ك',
  l: 'ل', m: 'م', n: 'ن', w: 'و', g: 'ج', p: 'ب', v: 'ف', c: 'ك', h: 'ه',
  a: 'ا', i: 'ي', o: 'و', u: 'و', y: 'ي', e: '',
}

/**
 * Rewrite a franco-Arabic token into Arabic letters.
 * 3' / 3` are treated as ع (people type both), the letter alternatives
 * (sh, kh, gh, aa) win over single-letter mapping, and then the remaining
 * Latin letters are transliterated. It is a best-effort variant, never a
 * replacement: the original token stays searchable too.
 */
export function francoToArabic(token) {
  let s = String(token).toLowerCase().replace(/3['`]/g, 'ع')
  s = s.replace(/sh/g, 'ش').replace(/kh/g, 'خ').replace(/gh/g, 'غ').replace(/ee/g, 'ي').replace(/oo/g, 'و').replace(/aa/g, 'ع')
  s = s.replace(/[0-9]/g, (d) => DIGIT_TO_ARABIC[d] || d)
  s = s.replace(/[a-z]/g, (c) => LETTER_TO_ARABIC[c] ?? c)
  return normalizeArabic(s)
}

/* ------------------------------- tokenizer -------------------------------- */
/** Function words that carry no intent on their own. */
export const STOPWORDS = new Set([
  ...'a an the is are was were be been being am do does did doing have has had i you he she it we they me my your his her its our their this that these those of to for in on at by with from as and or but not no yes can could would should will shall may might must about tell show give please what which who whom how when where why like'.split(
    ' ',
  ),
  ...'der die das den dem des ein eine einer eines und oder aber ist sind war waren ich du er sie es wir ihr mich mir dich dir uns euch mein meine dein deine was welche welcher wie wo wann warum bitte uber von zu mit im am fur auf aus bei kann konnten wurde werden wird nicht kein keine'.split(
    ' ',
  ),
  ...'من في علي على عن الي الى اللي ال هو هي انا انت انتم ممكن هل يا و او ثم قد كان كانت يكون تكون هذا هذه ذلك تلك الذي التي كل بعض مع بلا بدون'.split(
    ' ',
  ),
])

/** Trim a token to its searchable variants (raw + franco + article-stripped Arabic). */
export function tokenize(input) {
  const normal = normalizeText(input)
  const parts = normal.split(/[^a-z0-9\u0600-\u06FF']+/).filter(Boolean)
  const out = []
  for (const raw of parts) {
    if (!raw || raw.length < 2) continue
    const variants = new Set([raw])
    if (/^[a-z0-9']+$/.test(raw) && /[0-9']/.test(raw)) variants.add(francoToArabic(raw))
    if (/^[a-z]+$/.test(raw) && /(sh|kh|gh|th|dh|aa)/.test(raw)) variants.add(francoToArabic(raw))
    if (HAS_ARABIC.test(raw) && raw.startsWith('ال') && raw.length > 4) variants.add(raw.slice(2))
    out.push({ raw, variants: [...variants] })
  }
  return out
}

/* --------------------------- trigram similarity --------------------------- */

export function trigrams(input) {
  const s = ` ${normalizeText(input).replace(/\s+/g, ' ').trim()} `
  const set = new Set()
  for (let i = 0; i < s.length - 2; i++) set.add(s.slice(i, i + 3))
  return set
}

/** Dice coefficient over character trigrams (0..1). */
export function trigramScore(a, b) {
  const A = typeof a === 'string' ? trigrams(a) : a
  const B = typeof b === 'string' ? trigrams(b) : b
  if (!A.size || !B.size) return 0
  let hits = 0
  for (const g of A) if (B.has(g)) hits++
  return (2 * hits) / (A.size + B.size)
}

/* ------------------------------ TF-IDF ranker ----------------------------- */

/**
 * A very small English stemmer, applied to both sides of a search.
 *
 * Retrieval compares whole words, so without this "what do you read" cannot find a passage
 * that says "reading", and "build" cannot find "building". Only the endings that change
 * nothing but the grammar are folded, and only for Latin words long enough that the stem
 * stays a word; anything else is left exactly as written.
 */
export function stem(term) {
  if (!/^[a-z][a-z'-]+$/.test(term) || term.length < 4) return term
  let s = term.replace(/'s$/, '')
  if (s.length > 4 && s.endsWith('ies')) return `${s.slice(0, -3)}y`
  if (s.length > 5 && s.endsWith('ing')) {
    s = s.slice(0, -3)
    // "running" -> "runn" -> "run": undo a doubled final consonant.
    if (/([b-df-hj-np-tv-z])\1$/.test(s)) s = s.slice(0, -1)
    return s
  }
  if (s.length > 5 && s.endsWith('ed')) return s.slice(0, -2)
  if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss') && !s.endsWith('us') && !s.endsWith('is')) return s.slice(0, -1)
  return s
}

const termsOf = (text) => {
  const set = new Set()
  for (const tok of tokenize(text)) {
    // A stopword's franco variant must not become a term: "the" transliterates to a
    // two-letter Arabic word that every English document would then contain.
    if (STOPWORDS.has(tok.raw)) continue
    for (const v of tok.variants) {
      if (v.length > 1 && !STOPWORDS.has(v)) set.add(stem(v))
    }
  }
  return [...set]
}

/**
 * Rank documents against a query with TF-IDF weights and cosine similarity.
 * Kept for the project recommender, where every card is the same shape and length.
 * docs: [{ id, text }] -> [{ id, score, shared }] sorted by score, best first.
 */
export function rankDocuments(query, docs) {
  const docTerms = docs.map((d) => termsOf(d.text))
  const df = new Map()
  for (const terms of docTerms) for (const t of terms) df.set(t, (df.get(t) || 0) + 1)
  const idf = (t) => Math.log((docs.length + 1) / ((df.get(t) || 0) + 1)) + 1

  const qTerms = termsOf(query)
  const qVec = new Map(qTerms.map((t) => [t, idf(t)]))
  const qNorm = Math.hypot(...qVec.values()) || 0

  return docs
    .map((doc, i) => {
      const vec = new Map(docTerms[i].map((t) => [t, idf(t)]))
      const norm = Math.hypot(...vec.values()) || 1
      let dot = 0
      const shared = []
      for (const [t, w] of qVec) {
        if (vec.has(t)) {
          dot += w * vec.get(t)
          shared.push(t)
        }
      }
      return { id: doc.id, score: qNorm ? dot / (qNorm * norm) : 0, shared }
    })
    .sort((a, b) => b.score - a.score)
}


/* -------------------------------- BM25 ranker ----------------------------- */

/**
 * Rank documents with BM25 (k1 = 1.2, b = 0.75).
 *
 * Cosine over TF-IDF rewards a document for containing more words, which is the wrong
 * signal when the units differ in length: a one-line CV bullet against a whole section.
 * BM25 normalises by document length and saturates term frequency, so a short passage that
 * actually answers the question can outrank a long one that merely mentions it.
 *
 * docs: [{ id, text }] -> [{ id, score, shared, coverage, weighted }] sorted by score, best first.
 *
 * coverage is the share of the query's content terms the document contains. weighted is the
 * same share measured in information rather than in words: a term that appears in almost every
 * passage ("school", "experience") counts for little, a term only one passage uses ("hydrogen")
 * counts for a lot. The assistant uses both, because a plain word count lets a common word in a
 * question drag a passage that is not about it to the top.
 */
export function rankBM25(query, docs, { k1 = 1.2, b = 0.75 } = {}) {
  if (!docs.length) return []
  const docTerms = docs.map((doc) => termsOf(doc.text))
  const lengths = docTerms.map((terms) => terms.length)
  const average = lengths.reduce((sum, n) => sum + n, 0) / docs.length || 1

  const df = new Map()
  for (const terms of docTerms) for (const term of terms) df.set(term, (df.get(term) || 0) + 1)
  const idf = (term) => Math.log(1 + (docs.length - (df.get(term) || 0) + 0.5) / ((df.get(term) || 0) + 0.5))

  const qTerms = new Set(termsOf(query))
  let queryWeight = 0
  for (const term of qTerms) queryWeight += idf(term)

  return docs
    .map((doc, i) => {
      const counts = new Map()
      for (const term of docTerms[i]) counts.set(term, (counts.get(term) || 0) + 1)
      let score = 0
      let matchedWeight = 0
      const shared = []
      for (const term of qTerms) {
        const tf = counts.get(term)
        if (!tf) continue
        shared.push(term)
        matchedWeight += idf(term)
        score += idf(term) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * lengths[i]) / average)))
      }
      return {
        id: doc.id,
        score,
        shared,
        coverage: qTerms.size ? shared.length / qTerms.size : 0,
        weighted: queryWeight ? matchedWeight / queryWeight : 0,
      }
    })
    .sort((a, b) => b.score - a.score)
}
