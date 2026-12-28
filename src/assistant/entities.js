/*
 * Entity resolution: turn "qestit", "the audio thing", "huawei" into one record.
 *
 * Without this, "qestit" scores as a generic experience question and the visitor gets all
 * three jobs back. Entities are built from data.js, so a new project or certificate is
 * resolvable as soon as it is added; only the aliases (what a visitor might actually type)
 * and the CV chunk links are declared here.
 */

import { CERTIFICATIONS, EDUCATION, EXPERIENCE, EXTRAS, PROJECTS } from '../data.js'
import { CV_CHUNKS } from './cv.js'
import { normalizeText } from './nlp.js'

/** Aliases are matched after normalisation, so keep them lowercase and unaccented. */
const ALIASES = {
  acud: ['acud', 'administrative capital', 'smart city'],
  qestit: ['qestit', 'kwestit', 'qestit group'],
  concentrix: ['concentrix', 'customer service', 'call center', 'call centre'],
  visualizer: ['visualizer', 'visualiser', 'visualization', 'visualisation', 'audio engine', 'web audio', 'cm1010'],
  platformer: ['platformer', 'rick', 'morty', 'rick and morty', 'cm1005'],
  cancer: ['cancer', 'earlylight', 'early light', 'cancer detection', 'tumour', 'tumor', 'oncology', 'skin cancer', 'breast cancer', 'brain mri'],
  paperwork: ['plainchart', 'plain chart', 'medical paperwork', 'paperwork', 'discharge papers', 'deidentification', 'de identification', 'medical text', 'hospital bills', 'hospital bill'],
  wardwatch: ['wardwatch', 'ward watch', 'sepsis', 'readmission', 'early warning', 'hospital ward'],
  hemoscope: ['hemoscope', 'blood test', 'blood tests', 'blood count', 'anaemia', 'anemia', 'iron deficiency'],
  foresight: ['foresight', 'predictive maintenance', 'remaining useful life', 'bearing', 'bearings', 'vibration', 'smart report'],
  sentinel: ['sentinel', 'fraud', 'card fraud', 'credit card', 'scam', 'bank statement', 'repayment', 'loan risk'],
  sara7a: ['sara7a', 'youth meeting', 'anonymous q a', 'questions and answers', 'q and a', 'q a'],
  hearing: ['hearing', 'assistive', 'max4466', 'deaf', 'bluetooth', 'microphone'],
  arduino: ['arduino', 'irrigation', 'soil'],
  water: ['filtration', 'charcoal', 'resin'],
  ieee: ['ieee', 'codeforces', 'competitive programming', 'hti'],
  mars: ['live in mars', 'mars', 'it committee'],
  tedx: ['tedx', 'enigma'],
  huawei: ['huawei', 'hcia'],
  'ml-specialization': ['machine learning specialization', 'deeplearning', 'andrew ng'],
  sap: ['sap', 'dual study'],
  mckinsey: ['mckinsey', 'forward program'],
  datacamp: ['datacamp', 'github foundations'],
  anthropic: ['anthropic', 'claude code'],
  prompters: ['prompters', 'dubai future'],
  bsc: ['university of london', 'bsc', 'eue'],
  stem: ['red sea', 'stem school'],
}

/** Certificate name -> the alias key and CV chunks that describe it. */
const CERT_KEYS = {
  'HCIA-AI V4.0': 'huawei',
  'Machine Learning Specialization': 'ml-specialization',
  'Claude Code in Action': 'anthropic',
  'SAP Dual Study Program': 'sap',
  'McKinsey Forward Program': 'mckinsey',
  'GitHub Foundations': 'datacamp',
  '1 Million Prompters': 'prompters',
}

/**
 * Topics the page never prints: the long edition of the CV is their only source, so they
 * answer by quoting it. Declaring them here (rather than in data.js) keeps them off the page
 * while still making them resolvable, and a label key keeps the topic named in the visitor's
 * language.
 *
 * `limit` is how many passages the answer may quote: two by default, more for a topic the CV
 * itself lists (four interests, three soft skills).
 */
export const CV_TOPICS = [
  {
    id: 'interests',
    labelKey: 'chat.interests',
    intent: 'about',
    limit: 4,
    aliases: ['interests', 'interest', 'hobbies', 'hobby', 'free time', 'spare time', 'for fun', 'pastimes', 'gym', 'fitness', 'reading', 'books'],
    chunks: ['interest-reading', 'interest-technology', 'interest-gym', 'interest-learning'],
  },
  {
    id: 'soft-skills',
    labelKey: 'chat.softSkills',
    intent: 'skills',
    limit: 3,
    aliases: ['soft skills', 'soft skill', 'strengths', 'strength', 'people skills'],
    chunks: [
      'soft-leadership',
      'soft-presentation',
      'soft-pressure',
      'soft-embedded',
      'soft-sound',
      'soft-teamwork',
      'soft-adaptation',
      'soft-video',
      'soft-programming',
      'soft-office',
    ],
  },
  {
    id: 'beam',
    label: 'Beam · Egypt Grand Challenge',
    intent: 'projects',
    aliases: ['beam', 'grand challenge'],
    chunks: ['beam'],
  },
  {
    id: 'make-energy',
    label: 'Make Energy',
    intent: 'projects',
    aliases: ['make energy', 'hydrogen', 'microwave', 'catalyst'],
    chunks: ['make-energy'],
  },
  {
    id: 'coralangian',
    label: 'Giant Coralangian',
    intent: 'projects',
    aliases: ['coralangian', 'giant coralangian', 'sold out'],
    chunks: ['coralangian'],
  },
  {
    id: 'lion-lamb',
    label: 'Lion & Lamb',
    intent: 'projects',
    aliases: ['lion and lamb', 'lion lamb'],
    chunks: ['lion-lamb'],
  },
  {
    id: 'relativity-video',
    label: 'Relativity · video editing',
    intent: 'projects',
    aliases: ['relativity', 'time relativity'],
    chunks: ['relativity-video'],
  },
  {
    id: 'brooks-brainery',
    label: 'Brooks Brainery',
    intent: 'credentials',
    aliases: ['brooks brainery', 'brainery'],
    chunks: ['brooks-brainery'],
  },
  {
    id: 'climate-olympiad',
    label: 'Climate Science Olympiad',
    intent: 'extras',
    aliases: ['climate science olympiad', 'climate olympiad', 'climate'],
    chunks: ['climate-olympiad'],
  },
  {
    id: 'math-olympiad',
    label: 'Math Olympiad',
    intent: 'extras',
    aliases: ['math olympiad', 'maths olympiad', 'math olympiads'],
    chunks: ['math-olympiad'],
  },
  {
    id: 'experimental-digital',
    label: 'Experimental Digital Summer Program',
    intent: 'extras',
    aliases: ['experimental digital', 'digital summer program'],
    chunks: ['experimental-digital'],
  },
]

const chunksFor = (id) => CV_CHUNKS.filter((chunk) => chunk.entities.includes(id)).map((chunk) => chunk.id)
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const aliasesFor = (id) => ALIASES[id] || [id]

/**
 * Build the entity index for one language.
 *
 * @param t       translator from useI18n()
 * @param dates   (item) => "Jul 2026 — Oct 2026" in the current language
 * @param month   (iso) => "Sep 2026", for items with a single date
 */
export function buildEntities(t, dates, month) {
  const entities = []

  for (const job of EXPERIENCE) {
    entities.push({
      id: job.id,
      kind: 'job',
      label: `${t(`exp.${job.id}.role`)} · ${job.org}`,
      detail: `${dates(job)} · ${t(`exp.${job.id}.summary`)}`,
      aliases: aliasesFor(job.id),
      chunks: chunksFor(job.id),
      intent: 'experience',
    })
  }

  for (const project of PROJECTS) {
    entities.push({
      id: project.id,
      kind: 'project',
      label: project.title,
      detail: `${t(`proj.${project.id}.blurb`)} · ${(project.stack || []).join(' · ')}`,
      aliases: aliasesFor(project.id),
      chunks: chunksFor(project.id),
      intent: 'projects',
      demo: project.demo || null,
      repo: project.repo || null,
    })
  }

  for (const item of EXTRAS) {
    entities.push({
      id: item.id,
      kind: 'extra',
      label: `${t(`extras.${item.id}.role`)} · ${item.org}`,
      detail: `${dates(item)} · ${t(`extras.${item.id}.note`)}`,
      aliases: aliasesFor(item.id),
      chunks: chunksFor(item.id),
      intent: 'extras',
    })
  }

  for (const cert of CERTIFICATIONS) {
    const key = CERT_KEYS[cert.name]
    entities.push({
      // The id is the chunk group the CV tags use, so a quoted certificate passage can name
      // the certificate it came from instead of falling back to the section title.
      id: key || slug(cert.name),
      kind: 'cert',
      label: `${cert.name} · ${cert.issuer}`,
      detail: month(cert.date),
      aliases: key ? aliasesFor(key) : [slug(cert.name).replace(/-/g, ' ')],
      chunks: key ? chunksFor(key) : [],
      intent: 'credentials',
    })
  }

  for (const edu of EDUCATION) {
    entities.push({
      id: edu.id,
      kind: 'education',
      label: `${t(edu.degreeKey)} · ${edu.school}`,
      detail: `${dates(edu)} · ${t(edu.place)}`,
      aliases: aliasesFor(edu.id),
      chunks: chunksFor(edu.id),
      intent: 'education',
    })
  }

  for (const topic of CV_TOPICS) {
    entities.push({
      id: topic.id,
      kind: 'cv',
      // The topic is named in the visitor's language, and that name is also an alias, so
      // "what are your interests?" works in Arabic or German without a second keyword list.
      label: topic.label || t(topic.labelKey),
      detail: '',
      aliases: topic.labelKey ? [...topic.aliases, normalizeText(t(topic.labelKey))] : topic.aliases,
      chunks: topic.chunks,
      intent: topic.intent,
      limit: topic.limit || 2,
    })
  }

  // Longest alias first, so "machine learning specialization" wins over "machine".
  return entities.map((entity) => ({
    ...entity,
    aliases: [...entity.aliases].sort((a, b) => b.length - a.length),
  }))
}
