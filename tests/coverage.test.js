/*
 * Coverage: every possibility the corpus offers, checked exhaustively.
 *
 * The assistant only knows what the CV says, so its limits are the corpus's limits. This file
 * enumerates those limits instead of sampling them: each passage must be findable from its own
 * words, each named topic must resolve from each of its aliases, each passage must have a route
 * in, and each of the 29 interface languages must answer in its own words. When a passage is
 * added to cv.js or a topic to entities.js, this file fails until the assistant can reach it.
 */

import fs from 'node:fs'
import path from 'node:path'
import { createAssistant } from '../src/assistant/chat.js'
import { buildEntities } from '../src/assistant/entities.js'
import { CV_TOPICS } from '../src/assistant/entities.js'
import { CV_CHUNKS, cvIndex } from '../src/assistant/cv.js'
import { rankBM25 } from '../src/assistant/nlp.js'
import en from '../src/locales/en.json'

const dir = path.resolve(__dirname, '../src/locales')
const load = (code) => JSON.parse(fs.readFileSync(path.join(dir, `${code}.json`), 'utf8'))
const translator = (messages) => (key, vars) => {
  let text = messages[key] ?? en[key] ?? key
  if (vars) for (const name of Object.keys(vars)) text = text.split(`{${name}}`).join(vars[name])
  return text
}

const t = translator(en)
const assistant = createAssistant({ t, lang: 'en' })
const ask = (text) => assistant.answer(text)
const entities = buildEntities(t, (item) => `${item.start} — ${item.end || 'now'}`, (iso) => iso)
const chunkById = new Map(CV_CHUNKS.map((chunk) => [chunk.id, chunk]))

describe('every passage is retrievable', () => {
  it('ranks each passage first for its own words', () => {
    const docs = cvIndex()
    for (const chunk of CV_CHUNKS) {
      const top = rankBM25(chunk.text, docs)[0]
      expect(top.id, chunk.id).toBe(chunk.id)
      expect(top.coverage, chunk.id).toBe(1)
      expect(top.weighted, chunk.id).toBeGreaterThan(0.999)
    }
  })

  it('never answers a passage with a dead end', () => {
    for (const chunk of CV_CHUNKS) {
      const answer = ask(chunk.text.slice(0, 100))
      expect(answer.intent, chunk.id).not.toBe('none')
      expect(answer.body || answer.items.length, chunk.id).toBeTruthy()
    }
  })

  it('labels a passage from the long edition as detail, not as a page', () => {
    for (const chunk of CV_CHUNKS) {
      if (chunk.doc === 'long') expect(chunk.page, chunk.id).toBeUndefined()
      else expect([1, 2], chunk.id).toContain(chunk.page)
    }
  })
})

describe('every passage has a way in', () => {
  it('is tagged with a section, a topic or an entity', () => {
    const sections = new Set(['summary', 'experience', 'education', 'projects', 'skills', 'extras', 'about'])
    const topics = new Set(CV_TOPICS.map((topic) => topic.id))
    for (const chunk of CV_CHUNKS) {
      const reachable = sections.has(chunk.section) || chunk.entities.length > 0 || topics.has(chunk.section)
      expect(reachable, `${chunk.id} (section ${chunk.section})`).toBe(true)
    }
  })

  it('links only to entities and passages that exist', () => {
    const ids = new Set(entities.map((entity) => entity.id))
    for (const chunk of CV_CHUNKS) for (const id of chunk.entities) expect(ids.has(id), chunk.id).toBe(true)
    for (const topic of CV_TOPICS) for (const id of topic.chunks) expect(chunkById.has(id), topic.id).toBe(true)
    for (const entity of entities) for (const id of entity.chunks) expect(chunkById.has(id), entity.id).toBe(true)
  })

  it('offers a way to the CV detail of every named thing that has one', () => {
    for (const entity of entities.filter((item) => item.chunks.length > 0)) {
      const answer = ask(`tell me about ${entity.aliases[0]}`)
      const reachable = Boolean(answer.source) || answer.followUps.length > 0 || Boolean(answer.body)
      expect(reachable, `${entity.id} / ${entity.aliases[0]}`).toBe(true)
    }
  })
})

describe('named topics answer from the CV', () => {
  it('resolves every alias to its own record', () => {
    for (const entity of entities) {
      for (const alias of entity.aliases) {
        expect(ask(`tell me about ${alias}`).title, `${entity.id} / ${alias}`).toBe(entity.label)
      }
    }
  })

  it('keeps aliases normalised, so a normalised question can match them', () => {
    for (const topic of CV_TOPICS) {
      for (const alias of topic.aliases) {
        expect(` ${alias} `.trim(), `${topic.id} / ${alias}`).toBe(alias.toLowerCase())
      }
    }
  })

  it('names a topic with a page key instead of an untranslated word', () => {
    for (const topic of CV_TOPICS) {
      if (topic.labelKey) expect(en[topic.labelKey], topic.id).toBeTruthy()
      else expect(topic.label, topic.id).toBeTruthy()
    }
  })

  it('answers the interests in full and the soft skills in a short list', () => {
    const interests = ask('what are your interests?')
    expect(interests.title).toBe(en['chat.interests'])
    for (const id of ['interest-reading', 'interest-technology', 'interest-gym', 'interest-learning']) {
      expect(interests.body, id).toContain(chunkById.get(id).text.slice(0, 40))
    }
    const soft = ask('what are your soft skills?')
    expect(soft.title).toBe(en['chat.softSkills'])
    expect(soft.body.length).toBeGreaterThan(200)
  })

  it('still quotes a specific detail rather than the whole topic', () => {
    const gym = ask('do you go to the gym?')
    expect(gym.body).toContain('fitness')
    expect(gym.body).not.toContain('books are the foundation')
  })
})

describe('every language can ask everything', () => {
  const codes = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.replace('.json', ''))

  it('has one file per language', () => {
    expect(codes.length).toBe(29)
  })

  it('answers sections, topics, the CV and refusals in each language', () => {
    for (const code of codes) {
      const messages = load(code)
      const localT = translator(messages)
      const localAsk = (text) => createAssistant({ t: localT, lang: code }).answer(text)

      expect(localAsk('skills').title, code).toBe(messages['skills.title'])
      expect(localAsk('what are your interests?').title, code).toBe(messages['chat.interests'])
      expect(localAsk('what are your soft skills?').title, code).toBe(messages['chat.softSkills'])
      expect(localAsk('the beam').title, code).toBe('Beam · Egypt Grand Challenge')
      expect(localAsk('qqq zzz xyzzy').body, code).toBe(messages['chat.noMatch'])
      expect(localAsk('hello').body, code).toBe(messages['chat.greeting'])
    }
  })
})

describe('nothing private reaches the corpus', () => {
  const corpus = CV_CHUNKS.map((chunk) => chunk.text).join('\n')

  it('holds no unpublished claim', () => {
    for (const forbidden of [/scholarship/i, /date of birth/i, /ielts/i, /french/i, /home address/i, /national id/i, /registration number/i]) {
      expect(corpus, String(forbidden)).not.toMatch(forbidden)
    }
  })

  it('keeps every long-edition passage off the page', () => {
    const page = ['experience', 'projects', 'skills', 'education', 'credentials', 'extras', 'about', 'languages', 'contact']
      .map((intent) => ask(intent))
      .flatMap((answer) => [answer.body || '', ...answer.items.map((item) => `${item.label} ${item.detail}`)])
      .join(' ')
    for (const chunk of CV_CHUNKS.filter((item) => item.doc === 'long')) {
      expect(page, chunk.id).not.toContain(chunk.text.slice(0, 40))
    }
  })
})
