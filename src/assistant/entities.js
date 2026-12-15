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

/** Aliases are matched after normalisation, so keep them lowercase and unaccented. */
const ALIASES = {
  acud: ['acud', 'administrative capital', 'smart city'],
  qestit: ['qestit', 'kwestit', 'qestit group'],
  concentrix: ['concentrix', 'customer service', 'call center', 'call centre'],
  visualizer: ['visualizer', 'visualiser', 'visualization', 'visualisation', 'audio engine', 'web audio', 'cm1010'],
  platformer: ['platformer', 'rick', 'morty', 'rick and morty', 'cm1005'],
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
      id: slug(cert.name),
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

  // Longest alias first, so "machine learning specialization" wins over "machine".
  return entities.map((entity) => ({
    ...entity,
    aliases: [...entity.aliases].sort((a, b) => b.length - a.length),
  }))
}
