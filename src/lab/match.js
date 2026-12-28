/**
 * Fit check: how much of a job description this page can actually back up.
 *
 * It is deliberately lexical and inspectable. There is no model and no network: the description is
 * tokenised with the assistant's own normaliser and stemmer, every document on the page becomes a
 * bag of terms, and each term is weighted by inverse document frequency so that "team" cannot count
 * as much as "reinforcement". The score is the share of the description's *information* that the
 * page covers, the evidence is the documents that carry it, and the gaps are the terms that appear
 * nowhere. It compares words and evidence, not people; the UI says so.
 */
import { CERTIFICATIONS, EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SKILL_GROUPS } from '../data.js'
import { stem, STOPWORDS, tokenize } from '../assistant/nlp.js'

/** Words that appear in every job advert and mean nothing about the work. */
const JOB_STOP = new Set(
  `about above after again against all also although always among another any anyone anything are around
   back because been before being below best better between both bring built business can cannot could
   bonus clear colleague colleagues comfortable day days describe description do does doing done
   documentation down during each either else enough even ever every everyone everything experience
   experienced few find first focus following for from further get gets give given go going good great
   had has have having help here how however ideal if into it its itself just keep kind know known last
   least less let like look looking lot made make makes many may maybe me might ml more most much must
   need needs new next nice no not now of off often on once one only or other others our out over own
   part per plus present presentation put reading really required requirement requirements
   responsibility responsibilities result results role roles same say see seem shall she short should
   show side since small so some someone something still strong such take than that the their them then
   team teams player players
   there these they thing things think this those through time to together too toward under until up
   upon us use used uses using very want way we well what when where whether which while who whole why
   will with within without work working would write writing year years you your yours`
    .split(/\s+/)
    .filter(Boolean),
)

/** One document the page can cite. `terms` is filled in after every document exists. */
function makeDoc(id, kind, title, href, parts) {
  return { id, kind, title, href, text: parts.filter(Boolean).join(' '), terms: new Set() }
}

/**
 * Build the searchable page: every project, role, skill group, certification and the education
 * history, in the visitor's language where the text is translated. Stable order, stable ids.
 */
export function buildCorpus(t) {
  const docs = []
  docs.push(makeDoc('profile', 'profile', PROFILE.name, '#home', [t('hero.lede')]))

  for (const e of EXPERIENCE) {
    const parts = [e.org, t(`exp.${e.id}.role`), t(`exp.${e.id}.summary`), ...e.stack]
    for (let i = 1; i <= e.bullets; i++) parts.push(t(`exp.${e.id}.b${i}`))
    docs.push(makeDoc(`exp-${e.id}`, 'experience', e.org, '#experience', parts))
  }

  for (const edu of EDUCATION) {
    const parts = [edu.school, t(edu.degreeKey), ...(edu.coursework || []), edu.noteKey ? t(edu.noteKey) : '']
    docs.push(makeDoc(`edu-${edu.id}`, 'education', edu.school, '#education', parts))
  }

  for (const p of PROJECTS) {
    const parts = [p.title, p.contextKey ? t(p.contextKey) : p.context, ...p.stack]
    for (let i = 1; i <= p.bullets; i++) parts.push(t(`proj.${p.id}.b${i}`))
    parts.push(t(`proj.${p.id}.blurb`))
    docs.push(makeDoc(`proj-${p.id}`, 'project', p.title, '#projects', parts))
  }

  for (const group of SKILL_GROUPS) {
    const parts = [t(group.label), ...group.items.map((item) => item.k ? t(item.k) : item.n)]
    docs.push(makeDoc(`skill-${group.id}`, 'skill', t(group.label), '#skills', parts))
  }

  for (const cert of CERTIFICATIONS) {
    docs.push(makeDoc(`cert-${cert.name}`, 'certification', cert.name, '#credentials', [cert.name, cert.issuer]))
  }

  for (const doc of docs) {
    doc.terms = new Set(contentTerms(doc.text).map((x) => x.term))
  }
  return docs
}

/**
 * Distinct content terms of a text, stemmed, in first-seen order.
 *
 * Repeating a word must not move the score, so duplicates are dropped here rather than counted as
 * frequency. Numbers are dropped: a year in a description is not a skill.
 */
export function contentTerms(text) {
  const out = []
  const seen = new Set()
  for (const { raw } of tokenize(String(text || ''))) {
    if (raw.length < 2 || JOB_STOP.has(raw) || STOPWORDS.has(raw)) continue
    if (/^\d{1,4}$/.test(raw)) continue
    const term = stem(raw)
    if (term.length < 2 || seen.has(term)) continue
    seen.add(term)
    out.push({ term, raw })
  }
  return out
}

/**
 * Score a description against a corpus.
 *
 * @returns {{status:'short'} | {
 *   status:'ok', score:number, compared:number, found:number,
 *   matched:Array<{id,kind,title,href,terms:string[],weight:number}>,
 *   gaps:string[]
 * }}
 */
export function analyze(text, docs, { evidence = 4, gapLimit = 6 } = {}) {
  const query = contentTerms(text)
  if (query.length < 3) return { status: 'short' }

  const freq = new Map()
  for (const doc of docs) {
    for (const term of doc.terms) freq.set(term, (freq.get(term) || 0) + 1)
  }
  const idf = (term) => Math.log((docs.length + 1) / ((freq.get(term) || 0) + 0.5))

  let totalWeight = 0
  let foundWeight = 0
  const present = []
  for (const item of query) {
    const weight = idf(item.term)
    totalWeight += weight
    if (freq.has(item.term)) {
      foundWeight += weight
      present.push(item)
    }
  }
  if (!totalWeight) return { status: 'short' }

  const matched = docs
    .map((doc) => {
      let weight = 0
      const terms = []
      for (const item of present) {
        if (!doc.terms.has(item.term)) continue
        weight += idf(item.term)
        terms.push(item.raw)
      }
      return { id: doc.id, kind: doc.kind, title: doc.title, href: doc.href, terms, weight }
    })
    .filter((doc) => doc.terms.length > 0)
    .sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title))
    .slice(0, evidence)

  const gaps = query
    .filter((item) => !freq.has(item.term))
    .sort((a, b) => idf(b.term) - idf(a.term))
    .slice(0, gapLimit)
    .map((item) => item.raw)

  return {
    status: 'ok',
    score: Math.max(0, Math.min(100, Math.round((foundWeight / totalWeight) * 100))),
    compared: query.length,
    found: present.length,
    matched,
    gaps,
  }
}

/** A realistic internship advert, so the tool can be tried without finding a job post first. */
export const SAMPLE_JD = `AI/ML Engineering Intern

You will work with a small team to take models from a notebook to production.

Requirements
- Strong Python, with scikit-learn and TensorFlow for supervised learning.
- Experience with feature engineering, model evaluation and preprocessing.
- Comfortable with Git, SQL and reading code you did not write.
- Bonus: reinforcement learning, computer vision, Docker, Kubernetes and AWS.

You will present results to non-technical colleagues and write short, clear documentation.`
