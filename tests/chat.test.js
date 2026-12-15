import fs from 'node:fs'
import path from 'node:path'
import { LANGUAGES } from '../src/i18n.jsx'
import en from '../src/locales/en.json'
import { createAssistant } from '../src/chat.js'
import { PROFILE } from '../src/data.js'
import { ARABIC_MODEL, arabicLikeness, detectLanguage, repairArabic } from '../src/langid.js'
import { francoToArabic, normalizeText, rankDocuments, tokenize, trigramScore } from '../src/nlp.js'

const dir = path.resolve(__dirname, '../src/locales')
const load = (code) => JSON.parse(fs.readFileSync(path.join(dir, `${code}.json`), 'utf8'))

const messagesFor = (code) => load(code)
const translator = (messages) => (key, vars) => {
  let text = messages[key] ?? en[key] ?? key
  if (vars) for (const name of Object.keys(vars)) text = text.split(`{${name}}`).join(vars[name])
  return text
}

const t = translator(en)
const ask = (text) => createAssistant({ t, lang: 'en' }).answer(text)

describe('text normalisation', () => {
  it('folds Arabic diacritics and letter variants', () => {
    expect(normalizeText('أَهْلًا')).toBe('اهلا')
    expect(normalizeText('مُشْكِلَة')).toBe('مشكله')
    expect(normalizeText('إِسْتِشَارَة')).toBe('استشاره')
  })

  it('folds Latin case and German letters', () => {
    expect(normalizeText('ÜBER')).toBe('uber')
    expect(normalizeText('Größe')).toBe('grosse')
  })

  it('expands the Egyptian franco alphabet and its letter alternatives', () => {
    expect(francoToArabic('m4ro3')).toBe('مشروع')
    expect(francoToArabic('3ayez')).toBe('عايز')
    expect(francoToArabic('5ebra')).toBe('خبرا')
    expect(francoToArabic('8aly')).toBe('غالي')
    expect(francoToArabic('7aga')).toBe('حاجا')
  })

  it('keeps both the raw token and its Arabic reading', () => {
    const variants = tokenize('m4aree3').flatMap((token) => token.variants)
    expect(variants).toContain('m4aree3')
    expect(variants).toContain('مشاريع')
  })

  it('scores fuzzy phrasing above unrelated words', () => {
    expect(trigramScore('experience', 'experiance')).toBeGreaterThan(trigramScore('experience', 'aardvark'))
  })
})

describe('language identification', () => {
  it('labels English, Arabic, German, French, Spanish and franco', () => {
    expect(detectLanguage('Tell me about your projects').code).toBe('en')
    expect(detectLanguage('ما هي خبرتك؟')).toMatchObject({ code: 'ar', dir: 'rtl' })
    expect(detectLanguage('Was hast du studiert?').code).toBe('de')
    expect(detectLanguage('Quel projet est disponible ?').code).toBe('fr')
    expect(detectLanguage('Hola, ¿qué proyectos tienes?').code).toBe('es')
    expect(detectLanguage('3ayez a3raf el m4aree3')).toMatchObject({ code: 'arz-latn', dir: 'ltr' })
    expect(detectLanguage('3ayez a3raf el m4aree3').tag).toBe('arz-Latn')
  })

  it('does not mistake numbers or short English for franco', () => {
    expect(detectLanguage('3d audio').code).toBe('en')
    expect(detectLanguage('2026').code).toBe('und')
    expect(detectLanguage('').code).toBe('und')
    expect(detectLanguage('hello').code).toBe('en')
  })

  it('ships a real, tweet-trained model, not a placeholder', () => {
    expect(ARABIC_MODEL.tweets).toBeGreaterThan(5000)
    expect(ARABIC_MODEL.words).toBe(900)
    expect(Number.isFinite(arabicLikeness('انا بحب المشاريع الجديدة'))).toBe(true)
    expect(arabicLikeness('انا بحب المشاريع الجديدة')).toBeGreaterThan(arabicLikeness('qxzv qwrt'))
  })

  it('repairs nothing that is already a known word', () => {
    expect(repairArabic('مصر')).toBe('مصر')
    expect(repairArabic('zzzzz')).toBe('zzzzz')
  })
})

describe('retrieval ranker', () => {
  it('orders documents by shared meaning, best first', () => {
    const docs = [
      { id: 'audio', text: 'Web Audio API visualiser sound equaliser' },
      { id: 'hardware', text: 'ESP32 microphone Bluetooth circuit' },
      { id: 'science', text: 'water filtration charcoal resin' },
    ]
    const ranked = rankDocuments('audio equaliser', docs)
    expect(ranked[0].id).toBe('audio')
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score)
  })
})

describe('assistant answers', () => {
  it('routes the common questions to the right section', () => {
    const cases = [
      ['What projects have you built?', 'projects'],
      ['Where have you worked?', 'experience'],
      ['What are your skills?', 'skills'],
      ['Where did you study?', 'education'],
      ['What certificates do you have?', 'credentials'],
      ['Which languages do you speak?', 'languages'],
      ['How can I contact you?', 'contact'],
      ['Are you open to internships?', 'availability'],
      ['Where are you based?', 'location'],
      ['Can I download your CV?', 'cv'],
      ['What activities were you part of?', 'extras'],
      ['Who is George?', 'about'],
      ['hello', 'greeting'],
      ['thanks', 'thanks'],
    ]
    for (const [question, intent] of cases) {
      expect(ask(question).intent, question).toBe(intent)
    }
  })

  it('understands Arabic, German and Egyptian franco questions', () => {
    expect(ask('ما هي خبرتك؟').intent).toBe('experience')
    expect(ask('عايز اعرف المشاريع').intent).toBe('projects')
    expect(ask('Welche Projekte hast du gebaut?').intent).toBe('projects')
    expect(ask('Wie viele Sprachen sprichst du?').intent).toBe('languages')
    expect(ask('3ayez a3raf el m4aree3').intent).toBe('projects')
    expect(ask('el contact ezay?').intent).toBe('contact')
  })

  it('answers with the page’s own translated content', () => {
    const experience = ask('Where have you worked?')
    expect(experience.title).toBe(en['exp.title'])
    expect(experience.items).toHaveLength(3)
    expect(experience.items[0].label).toContain(en['exp.acud.role'])

    const contact = ask('How can I contact you?')
    expect(contact.links.map((l) => l.href)).toContain(`mailto:${PROFILE.email}`)
    expect(contact.links.some((l) => l.href.startsWith('tel:'))).toBe(true)
  })

  it('recommends a project from the words in the question', () => {
    const audio = ask('Which project fits audio and WebGL?')
    expect(audio.intent).toBe('recommend')
    expect(audio.title).toContain('3D Audio Visualiser')

    const arduino = ask('Which project uses Arduino sensors?')
    expect(arduino.intent).toBe('recommend')
    expect(arduino.title).toContain('Smart Irrigation System')
  })

  it('falls back to search, then admits when it has nothing', () => {
    expect(ask('reinforcement learning tour guide robot').intent).toBe('experience')
    expect(ask('What is the airspeed velocity of an unladen swallow?').intent).toBe('none')
    expect(ask('What is the airspeed velocity of an unladen swallow?').body).toBe(en['chat.noMatch'])
    expect(ask('').intent).toBe('none')
  })

  it('never invents an answer outside the locale keys', () => {
    const assistant = createAssistant({ t, lang: 'en' })
    const answer = assistant.answerIntent('contact', assistant.detectLanguage('contact'))
    expect(answer.body).toBe(en['contact.lede'])
    for (const item of answer.items) expect(item.label).not.toMatch(/^[a-z]+\.[a-z]/i)
  })
})

describe('assistant across every locale', () => {
  it('answers from each locale’s own strings without leaking keys', () => {
    for (const { code } of LANGUAGES) {
      const messages = messagesFor(code)
      const assistant = createAssistant({ t: translator(messages), lang: code })
      for (const intent of ['projects', 'experience', 'skills', 'education', 'credentials', 'languages', 'contact', 'availability', 'location', 'cv', 'extras', 'about']) {
        const answer = assistant.answerIntent(intent, { code, tag: code, dir: 'ltr' })
        const text = [answer.title, answer.body, ...answer.items.flatMap((i) => [i.label, i.detail])].filter(Boolean).join(' ')
        expect(text.trim().length, `${code}.${intent}`).toBeGreaterThan(0)
        expect(text, `${code}.${intent} leaked a key`).not.toMatch(/(^|\s)(chat|nav|exp|proj|edu|cred|skills|contact)\.[a-z]/i)
        expect(text, `${code}.${intent} mojibake`).not.toContain('\uFFFD')
      }
    }
  })

  it('keeps the UI vocabulary translated and parseable', () => {
    for (const { code } of LANGUAGES) {
      const messages = messagesFor(code)
      for (const key of ['chat.open', 'chat.note', 'chat.placeholder', 'chat.send', 'chat.close', 'chat.clear', 'chat.greeting', 'chat.thinking', 'chat.noMatch', 'chat.match', 'chat.recommend', 'chat.thanks']) {
        expect(messages[key], `${code}.${key}`).toBeTruthy()
        expect(messages[key], `${code}.${key} mojibake`).not.toContain('\uFFFD')
        expect(messages[key], `${code}.${key} leaked a key`).not.toMatch(/^chat\./)
      }
      expect(messages['chat.match'], code).toContain('{name}')
    }
  })
})

describe('privacy', () => {
  it('ships no network call in the assistant code', () => {
    const srcDir = path.resolve(__dirname, '../src')
    const files = fs.readdirSync(srcDir).filter((file) => /chat|nlp|langid/i.test(file) && file.endsWith('.js') || file === 'ChatPanel.jsx')
    expect(files.length).toBeGreaterThanOrEqual(3)
    for (const file of files) {
      const source = fs.readFileSync(path.join(srcDir, file), 'utf8')
      expect(source, file).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/)
    }
  })
})
