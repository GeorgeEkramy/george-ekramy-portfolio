import fs from 'node:fs'
import path from 'node:path'
import { LANGUAGES } from '../src/i18n.jsx'
import en from '../src/locales/en.json'
import { createAssistant } from '../src/assistant/chat.js'
import { CV_CHUNKS } from '../src/assistant/cv.js'
import { PROFILE, PROJECTS } from '../src/data.js'
import { ARABIC_MODEL, arabicLikeness, detectLanguage, repairArabic } from '../src/assistant/langid.js'
import { francoToArabic, normalizeText, rankBM25, rankDocuments, tokenize, trigramScore } from '../src/assistant/nlp.js'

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
    expect(audio.links).toEqual([
      { label: en['proj.open'], href: 'https://cm1010-music-visualizer.vercel.app', external: true },
      { label: en['proj.repo'], href: 'https://github.com/GeorgeEkramy/Music-Visualizer', external: true },
    ])

    const arduino = ask('Which project uses Arduino sensors?')
    expect(arduino.intent).toBe('recommend')
    expect(arduino.title).toContain('Smart Irrigation System')
    expect(arduino.links).toEqual([])

    const cancer = ask('Which project reads brain MRI scans?')
    expect(cancer.intent).toBe('recommend')
    expect(cancer.title).toContain('EarlyLight')
    expect(cancer.links).toEqual([
      { label: en['proj.repo'], href: 'https://github.com/GeorgeEkramy/cancer-detection-platform', external: true },
    ])
  })

  it('answers project cards and the overview with demos plus repository links', () => {
    const early = ask('tell me about EarlyLight')
    expect(early.intent).toBe('projects')
    expect(early.title).toContain('EarlyLight')
    expect(early.links).toEqual([
      { label: en['proj.repo'], href: 'https://github.com/GeorgeEkramy/cancer-detection-platform', external: true },
    ])
    expect(early.followUps.map((f) => f.plan.intent)).toEqual(['repos', 'contact'])

    const plain = ask('plainchart')
    expect(plain.links.map((link) => [link.label, link.href])).toEqual([
      [en['proj.open'], 'https://plainchart-paperwork.vercel.app'],
      [en['proj.repo'], 'https://github.com/GeorgeEkramy/medical-paperwork-assistant'],
    ])

    const overview = ask('What projects have you built?')
    expect(overview.intent).toBe('projects')
    expect(overview.links).toHaveLength(PROJECTS.filter((p) => p.demo || p.repo).reduce((n, p) => n + (p.demo ? 1 : 0) + (p.repo ? 1 : 0), 0))
    for (const project of PROJECTS) {
      if (project.demo) {
        expect(overview.links, project.id).toContainEqual({
          label: en['chat.linkDemo'].replace('{name}', project.title),
          href: project.demo,
          external: true,
        })
      }
      if (project.repo) {
        expect(overview.links, project.id).toContainEqual({
          label: en['chat.linkRepo'].replace('{name}', project.title),
          href: project.repo,
          external: true,
        })
      }
    }
  })

  it('lists every public repository when asked about GitHub and keeps contact questions on contact', () => {
    const answer = ask('Show me your GitHub repositories')
    expect(answer.intent).toBe('repos')
    expect(answer.title).toBe(en['chat.repos'])
    const repos = PROJECTS.filter((p) => p.repo)
    expect(answer.items.map((item) => item.label)).toEqual(repos.map((p) => p.title))
    expect(answer.links).toHaveLength(repos.length + 1)
    for (const project of repos) {
      expect(answer.links).toContainEqual({
        label: en['chat.linkRepo'].replace('{name}', project.title),
        href: project.repo,
        external: true,
      })
    }
    expect(answer.links.at(-1)).toEqual({ label: PROFILE.githubLabel, href: PROFILE.github, external: true })
    expect(answer.followUps.map((f) => f.plan.intent)).toEqual(['projects', 'contact'])
    expect(ask('How can I contact you?').intent).toBe('contact')
    expect(ask('github').intent).toBe('repos')
  })

  it('falls back to search, then admits when it has nothing', () => {
    const robot = ask('reinforcement learning tour guide robot')
    expect(robot.intent).toBe('depth')
    expect(robot.body).toContain('tour-guide robot')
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

describe('assistant reading the CV', () => {
  const quote = (answer) => answer.body || ''

  it('holds the detail the page leaves out', () => {
    const corpus = CV_CHUNKS.map((chunk) => chunk.text).join(' ')
    for (const fact of [
      'multilingual tour-guide robot',
      'only one of its kind in Egypt',
      'XSS and code injection',
      'critical file upload vulnerability with zero input validation',
      '#1 in KPIs',
      '600 s to 500 s',
      '750 s',
      'eight-band graphic equalizer',
      'ten interactive visualizations',
      'Perlin noise terrain',
      'Fibonacci-sphere',
      'WAV export',
      'zero image assets',
      'Codeforces',
      'entry management system',
    ]) {
      expect(corpus, fact).toContain(fact)
    }
  })

  it('answers a named employer with its own card, not the whole section', () => {
    const answer = ask('qestit')
    expect(answer.intent).toBe('experience')
    expect(answer.title).toContain('Qestit')
  })

  it('routes a topic to the passage that discusses it', () => {
    const security = ask('What security issues did you find?')
    expect(security.intent).toBe('depth')
    expect(security.body).toContain('Burp Suite')
    expect(security.body).toContain('XSS')

    const kpi = ask('What were your KPIs?')
    expect(kpi.body).toContain('#1 in KPIs')
    expect(kpi.body).toContain('600 s to 500 s')

    const engine = ask('How did you build the visualizer?')
    expect(engine.body).toContain('biquad')
    expect(engine.title).toContain('3D Audio Visualiser')
  })

  it('honours a section name inside a depth question', () => {
    const answer = ask('more detail on your experience')
    expect(answer.intent).toBe('depth')
    expect(answer.source.page).toBe(1)
    expect(answer.title).toContain('ACUD')
    expect(answer.body).toMatch(/machine learning training|reinforcement learning/)
  })

  it('lets a name win over a word that also means something else', () => {
    const mars = ask('What did you do at Live In Mars?')
    expect(mars.intent).toBe('extras')
    expect(mars.title).toContain('Live In Mars')

    expect(ask('Did you work with Bluetooth?').title).toBe('Assistive Hearing Device')
  })

  it('quotes the CV verbatim and offers the next level once', () => {
    const answer = ask('What security issues did you find?')
    const corpus = CV_CHUNKS.map((chunk) => chunk.text).join(' ')
    expect(corpus).toContain(quote(answer))
    expect(answer.followUps).toHaveLength(0)

    const card = ask('qestit')
    expect(card.followUps.map((f) => f.plan.intent)).toEqual(['depth', 'projects', 'skills'])
    expect(card.followUps[0].label).toBe(en['chat.depth'])
    expect(card.followUps[0].plan).toMatchObject({ intent: 'depth', entityId: 'qestit' })
    expect(card.followUps[1]).toMatchObject({ label: en['nav.projects'], plan: { intent: 'projects' } })
    expect(card.followUps[2]).toMatchObject({ label: en['nav.skills'], plan: { intent: 'skills' } })
  })

  it('marks the page a quote came from', () => {
    const answer = ask('tell me about Huawei')
    expect(answer.source.page).toBe(2)
    expect(answer.source.label).toContain('2')
  })

  it('ranks a short relevant passage over a long one that merely mentions it', () => {
    const docs = [
      { id: 'short', text: 'Perlin noise terrain mesh in WebGL' },
      {
        id: 'long',
        text: 'Perlin noise terrain mesh in WebGL and a biquad equalizer and WAV export and microphone recording and joyplots and spectrograms and beat detection and particles and drag and drop and depth buffer control and Fibonacci spheres and canvas transport panels and equalizer panels and lazy context creation',
      },
    ]
    const ranked = rankBM25('Perlin noise terrain', docs)
    expect(ranked[0].id).toBe('short')
    expect(ranked[0].coverage).toBe(1)
  })
})

describe('assistant across every locale', () => {
  it('answers from each locale’s own strings without leaking keys', () => {
    for (const { code } of LANGUAGES) {
      const messages = messagesFor(code)
      const assistant = createAssistant({ t: translator(messages), lang: code })
      for (const intent of ['projects', 'repos', 'experience', 'skills', 'education', 'credentials', 'languages', 'contact', 'availability', 'location', 'cv', 'extras', 'about']) {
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
      for (const key of ['chat.open', 'chat.note', 'chat.placeholder', 'chat.send', 'chat.close', 'chat.clear', 'chat.greeting', 'chat.thinking', 'chat.noMatch', 'chat.match', 'chat.recommend', 'chat.thanks', 'chat.depth', 'chat.cv.source', 'chat.cv.detail', 'chat.repos', 'chat.linkDemo', 'chat.linkRepo']) {
        expect(messages[key], `${code}.${key}`).toBeTruthy()
        expect(messages[key], `${code}.${key} mojibake`).not.toContain('\uFFFD')
        expect(messages[key], `${code}.${key} leaked a key`).not.toMatch(/^chat\./)
      }
      expect(messages['chat.match'], code).toContain('{name}')
      expect(messages['chat.cv.source'], code).toContain('{page}')
      expect(messages['chat.linkDemo'], code).toContain('{name}')
      expect(messages['chat.linkRepo'], code).toContain('{name}')
    }
  })
})

describe('privacy', () => {
  it('ships no network call in the assistant code', () => {
    const dir = path.resolve(__dirname, '../src/assistant')
    const files = fs.readdirSync(dir).filter((file) => /\.(js|jsx)$/.test(file))
    expect(files.length).toBeGreaterThanOrEqual(4)
    for (const file of files) {
      const source = fs.readFileSync(path.join(dir, file), 'utf8')
      expect(source, file).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/)
    }
  })
})
