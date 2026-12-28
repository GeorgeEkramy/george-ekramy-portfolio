/*
 * The on-device assistant.
 *
 * Three layers decide an answer, cheapest first:
 *
 *   1. Entity resolution - "qestit", "the audio thing", "huawei" collapse to one record
 *      (src/assistant/entities.js), so a named thing is answered on its own instead of
 *      returning a whole section.
 *   2. Intent match - multilingual keyword/stem scoring with franco-Arabic and one-edit
 *      Arabic repair (nlp.js, langid.js), including a `depth` intent for "how did you
 *      build it" and "more detail".
 *   3. Retrieval fallback - BM25 over one document per section, then over the CV itself
 *      (src/assistant/cv.js), which is where the detail the page does not show lives.
 *
 * Answers reuse the page's translation keys, so the assistant speaks every site language
 * without a second translation set. The one exception is a quoted CV passage: it is quoted
 * in the language it was written in (English) and labelled with its page, because a
 * paraphrase of a document the visitor can download is a claim nobody can check.
 */

import {
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCE,
  EXTRAS,
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  SPOKEN,
} from '../data.js'
import { formatMonth, languageName } from '../i18n.jsx'
import { CV_CHUNKS, cvIndex, cvIndexText, cvTagIndex } from './cv.js'
import { buildEntities } from './entities.js'
import { detectLanguage, repairArabic } from './langid.js'
import { normalizeText, rankBM25, rankDocuments, stemArabic, tokenize, trigramScore, STOPWORDS } from './nlp.js'

/* ------------------------------- utilities -------------------------------- */

const ARABIC = /[\u0600-\u06FF]/

function dates(item, lang, t) {
  if (!item.start) return ''
  const start = formatMonth(item.start, lang)
  const end = item.end ? formatMonth(item.end, lang) : t('ui.present')
  return start === end ? start : `${start} — ${end}`
}

function kindLabel(kind, t) {
  return t(`proj.filter${kind.charAt(0).toUpperCase()}${kind.slice(1)}`)
}

function projectDoc(p, t) {
  const bullets = Array.from({ length: p.bullets || 0 }, (_, i) => t(`proj.${p.id}.b${i + 1}`))
  return [p.title, p.contextKey ? t(p.contextKey) : p.context, p.kind, kindLabel(p.kind, t), p.demoLabel || '', p.repoLabel || '', ...(p.stack || []), t('proj.title'), t(`proj.${p.id}.blurb`), ...bullets]
    .filter(Boolean)
    .join(' ')
}

function sectionDocs(t, lang) {
  const exp = EXPERIENCE.map((job) =>
    [t(`exp.${job.id}.role`), job.org, t(`exp.${job.id}.summary`), ...Array.from({ length: job.bullets }, (_, i) => t(`exp.${job.id}.b${i + 1}`)), ...job.stack, dates(job, lang, t)].join(' '),
  ).join(' ')

  const edu = EDUCATION.map((e) => [t(e.degreeKey), e.school, t(e.place), e.coursework?.join(' '), e.noteKey ? t(e.noteKey) : '', dates(e, lang, t)].join(' ')).join(' ')

  const proj = PROJECTS.map((p) => projectDoc(p, t)).join(' ')
  const skills = SKILL_GROUPS.map((g) => [t(g.label), ...g.items.map((i) => (i.k ? t(i.k) : i.n))].join(' ')).join(' ')
  const cred = CERTIFICATIONS.map((c) => [c.name, c.issuer, formatMonth(c.date, lang)].join(' ')).join(' ')
  const talk = [t('langs.title'), ...SPOKEN.map((s) => `${languageName(s.code, lang)} ${t(s.level)}`)].join(' ')
  const contact = [t('contact.title'), t('contact.lede'), PROFILE.email, PROFILE.phone, PROFILE.linkedin, PROFILE.github, PROFILE.cv, t('place.cairo')].join(' ')
  const extras = EXTRAS.map((x) => [x.org, t(`extras.${x.id}.role`), t(`extras.${x.id}.note`), dates(x, lang, t)].join(' ')).join(' ')
  const about = [t('hero.eyebrow'), t('hero.titleA'), t('hero.titleB'), t('hero.lede'), t('hero.available')].join(' ')

  return [
    { id: 'experience', text: exp },
    { id: 'education', text: edu },
    { id: 'projects', text: proj },
    { id: 'skills', text: skills },
    { id: 'credentials', text: cred },
    { id: 'languages', text: talk },
    { id: 'contact', text: contact },
    { id: 'extras', text: extras },
    { id: 'about', text: about },
  ]
}

/** Section title key used when a CV passage answers a section-level question. */
const SECTION_TITLE = {
  experience: 'exp.title',
  education: 'edu.title',
  projects: 'proj.title',
  skills: 'skills.title',
  credentials: 'cred.title',
  extras: 'extras.title',
}

/* --------------------------------- intents -------------------------------- */

const INTENTS = {
  recommend: {
    strong: ['which project', 'what project', 'best project', 'project fits', 'project is best', 'recommend a project', 'suggest a project', 'suitable project', 'project for', 'انسب مشروع', 'افضل مشروع', 'مشروع يناسب', 'ترشح لي', 'رشح لي'],
    words: ['recommend', 'recommendation', 'suggest', 'suggestion', 'suitable', 'fits', 'fit', 'match', 'يناسب', 'يناسبني', 'مناسب', 'انسب', 'افضل', 'ترشح', 'رشح', 'yensab', 'ansab', 'afdal', 'empfiehl', 'passend', 'empfehlen', 'recomendar', 'recomienda', 'recommander', 'recommandez', 'consiglia', 'aanbevelen'],
  },
  depth: {
    strong: [
      'more detail',
      'more details',
      'in detail',
      'in depth',
      'deep dive',
      'tell me more',
      'under the hood',
      'how did you build',
      'how did you make',
      'how did he build',
      'how does it work',
      'how did you do',
      'from the cv',
      'from your cv',
      'from his cv',
      'cv says',
      'بالتفصيل',
      'اكتر تفاصيل',
      'تفاصيل اكتر',
      'ازاي عملت',
      'ازاي بنيت',
      'ازاي اشتغلت',
      'من السيرة الذاتية',
      'mehr details',
      'genauer erklart',
      'wie hast du',
      'btafsil',
      'ezay 3amalt',
    ],
    words: ['detail', 'details', 'detailed', 'exactly', 'specifically', 'technical', 'technically', 'implementation', 'implemented', 'internals', 'architecture', 'algorithm', 'algorithmic', 'deep', 'dive', 'security', 'vulnerability', 'vulnerabilities', 'xss', 'injection', 'burp', 'pentest', 'kpi', 'kpis', 'aht', 'metric', 'metrics', 'equalizer', 'equaliser', 'perlin', 'shader', 'beat', 'collision', 'physics', 'codeforces', 'تفاصيل', 'بالتفصيل', 'تفصيل', 'تقني', 'تقنيا', 'معماري', 'خوارزمية', 'امن', 'ثغرة', 'ثغرات', 'genau', 'detail', 'detalle', 'detalles', 'dettagli', 'detalhes', 'détails'],
  },
  projects: {
    strong: ['your projects', 'his projects', 'what has he built', 'what have you built', 'which projects', 'project portfolio', 'مشاريعك', 'مشاريعه', 'ايه المشاريع', 'المشاريع بتاعته'],
    words: ['project', 'projects', 'built', 'build', 'portfolio', 'game', 'visualizer', 'visualiser', 'platformer', 'arduino', 'مشروع', 'مشاريع', 'بني', 'بنيت', 'عملت', 'سويت', 'm4ro3', 'mashro3', 'm4aree3', 'masharee3', 'projekte', 'projekt', 'proyecto', 'proyectos', 'projet', 'projets', 'progetto', 'progetti', 'projeto', 'projetos', 'projecten'],
  },
  repos: {
    strong: [
      'github repositories',
      'github repos',
      'github projects',
      'public repositories',
      'public repos',
      'open source projects',
      'open source',
      'source code',
      'your github',
      'his github',
      'github account',
      'github profile',
      'مستودعات جيت هاب',
      'مستودعات github',
      'المستودعات العامة',
      'الكود المصدري',
      'حساب جيت هاب',
      'جيت هاب بتاعك',
      'offentliche repositories',
      'quellcode',
      'repositorios publicos',
      'codigo fuente',
      'depots publics',
      'code source',
      'repositori pubblici',
      'codice sorgente',
      'repositorios publicos',
      'codigo fonte',
      'openbare repositories',
      'broncode',
    ],
    words: [
      'repository',
      'repositories',
      'repo',
      'repos',
      'github',
      'git',
      'مستودع',
      'مستودعات',
      'ريبو',
      'كود',
      'repositorys',
      'repositorio',
      'repositorios',
      'repositorium',
      'depot',
      'depots',
      'repositorio',
      'repositorios',
      'repositori',
      'repozitorij',
      'репозиторий',
      'репозитории',
      'репозиторій',
      'репозиторії',
      'リポジトリ',
      '저장소',
      '仓库',
      '存储库',
      '儲存庫',
      'repozytorium',
      'repozytoria',
      'repozitar',
      'repozitare',
    ],
  },
  experience: {
    strong: ['your experience', 'his experience', 'work experience', 'where has he worked', 'where have you worked', 'your internship', 'his internship', 'الخبرة بتاعته', 'خبرتك', 'اشتغل فين', 'فين اشتغل'],
    words: ['experience', 'work', 'worked', 'working', 'job', 'career', 'intern', 'internship', 'company', 'acud', 'qestit', 'concentrix', 'خبرة', 'خبره', 'شغل', 'عمل', 'اشتغل', 'وظيفة', 'تدريب', 'شركة', '5ebra', 'sho8l', 'shoghl', 'erfahrung', 'beruf', 'praktikum', 'experiencia', 'esperienza', 'ervaring', 'experiência'],
  },
  skills: {
    strong: ['your skills', 'his skills', 'what can he do', 'what do you know', 'tech stack', 'المهارات بتاعته', 'مهاراتك', 'بيعرف ايه', 'بيستخدم ايه'],
    words: ['skill', 'skills', 'stack', 'tools', 'technology', 'technologies', 'python', 'tensorflow', 'pytorch', 'javascript', 'react', 'sql', 'مهارة', 'مهارات', 'قدرات', 'تقني', 'بيستخدم', 'يعرف', 'maharat', 'mahara', 'fahigkeiten', 'kenntnisse', 'habilidades', 'competencias', 'competences', 'competenze', 'competências', 'vaardigheden'],
  },
  education: {
    strong: ['where did he study', 'where do you study', 'your education', 'his education', 'تعليمك', 'دراستك', 'درس فين', 'اتعلم فين'],
    words: ['education', 'study', 'studied', 'studying', 'university', 'degree', 'school', 'bsc', 'coursework', 'تعليم', 'دراسة', 'دراسه', 'جامعة', 'جامعه', 'كلية', 'مدرسة', 'بكالوريوس', 'درست', 'ta3leem', 'derasa', 'gam3a', 'studium', 'ausbildung', 'universitat', 'educacion', 'formacion', 'formation', 'istruzione', 'formação', 'onderwijs'],
  },
  credentials: {
    strong: ['your certificates', 'his certificates', 'your certifications', 'what certificates', 'الشهادات بتاعته', 'شهاداتك'],
    words: ['certificate', 'certificates', 'certification', 'certifications', 'credential', 'credentials', 'course', 'courses', 'شهادة', 'شهادات', 'شهاداتي', 'كورس', 'كورسات', 'دورة', 'دورات', 'shahada', 'shahadat', 'zertifikat', 'kurs', 'certificados', 'certificats', 'certificati', 'certificaten'],
  },
  languages: {
    strong: ['what languages', 'which languages', 'languages spoken', 'does he speak', 'do you speak', 'بتتكلم ايه', 'بتتكلمي ايه', 'اللغات بتاعته'],
    words: ['language', 'languages', 'speak', 'speaks', 'spoken', 'arabic', 'english', 'german', 'french', 'لغة', 'لغات', 'لغه', 'بتتكلم', 'اتكلم', 'عربي', 'انجليزي', 'الماني', 'فرنساوي', 'loghat', 'logha', 'sprachen', 'spricht', 'idiomas', 'langues', 'lingue', 'linguas', 'talen'],
  },
  contact: {
    strong: ['how can i contact', 'how to contact', 'get in touch', 'reach him', 'reach you', 'contact details', 'ازاي اتواصل', 'ازاي اكلمه', 'بيانات التواصل'],
    words: ['contact', 'email', 'mail', 'phone', 'call', 'message', 'linkedin', 'github', 'whatsapp', 'hire', 'تواصل', 'ايميل', 'بريد', 'رقم', 'تليفون', 'موبايل', 'كلم', 'واتساب', 'لينكد', 'tawasol', 'raqm', 'kontakt', 'erreichen', 'contacto', 'contatto', 'contato', 'contactgegevens'],
  },
  availability: {
    strong: ['are you available', 'open to work', 'open to internships', 'looking for an internship', 'available for hire', 'متاح للشغل', 'بتدور على تدريب', 'مستعد للشغل'],
    words: ['available', 'availability', 'internship', 'internships', 'opportunity', 'opportunities', 'hiring', 'hire', 'متاح', 'متاحة', 'فرصة', 'فرص', 'شواغر', 'وظائف', 'تدريب', 'mota7', 'far9a', 'forsa', 'verfugbar', 'stelle', 'disponible', 'disponibilidad', 'disponibile', 'beschikbaar'],
  },
  location: {
    strong: ['where is he based', 'where are you based', 'where does he live', 'where do you live', 'ساكن فين', 'عايش فين', 'مكانه فين'],
    words: ['location', 'located', 'where', 'based', 'live', 'lives', 'cairo', 'egypt', 'giza', 'مكان', 'فين', 'القاهرة', 'القاهره', 'مصر', 'الجيزة', 'ساكن', 'عايش', 'fein', 'fen', 'makan', 'kairo', 'agypten', 'wohnort', 'ubicacion', 'lieu', 'luogo', 'localizacao', 'locatie'],
  },
  cv: {
    strong: ['download cv', 'your cv', 'his cv', 'resume download', 'السيرة الذاتية', 'السي في', 'تحميل السيرة'],
    words: ['cv', 'resume', 'download', 'pdf', 'lebenslauf', 'سيرة', 'سيفي', 'تحميل', 'seera', 'seerah'],
  },
  extras: {
    strong: ['volunteer work', 'leadership experience', 'extracurricular activities', 'outside of work', 'انشطة', 'تطوع', 'قيادة'],
    words: ['volunteer', 'volunteering', 'activities', 'activity', 'leadership', 'ieee', 'tedx', 'committee', 'نشاط', 'انشطة', 'انشطه', 'تطوع', 'قيادة', 'لجنة', 'aktivitat', 'ehrenamt', 'actividades', 'activites', 'attivita', 'atividades', 'activiteiten'],
  },
  about: {
    strong: ['who is george', 'who are you', 'about george', 'about yourself', 'tell me about him', 'مين جورج', 'عرفني بنفسك', 'نبذة عنه'],
    words: ['who', 'about', 'bio', 'introduction', 'yourself', 'george', 'مين', 'نبذة', 'عرفني', 'عن', 'wer', 'uber', 'mien', 'meen', 'sobre', 'propos'],
  },
  greeting: {
    strong: ['good morning', 'good evening', 'good afternoon', 'salam alaikum', 'assalamu alaikum', 'السلام عليكم', 'صباح الخير', 'مساء الخير', 'guten tag', 'guten morgen', 'gruss gott'],
    words: ['hello', 'hi', 'hey', 'salam', 'salaam', 'greetings', 'اهلا', 'مرحبا', 'مرحبًا', 'ازيك', 'ازايك', 'هاي', 'هالو', 'hallo', 'servus', 'moin', 'bonjour', 'salut', 'hola', 'ciao'],
  },
  thanks: {
    strong: ['thank you', 'thanks a lot', 'many thanks', 'شكرا جزيلا', 'متشكر جدا', 'vielen dank'],
    words: ['thanks', 'thank', 'thx', 'شكرا', 'متشكر', 'danke', 'merci', 'gracias', 'grazie'],
  },
}

/** Next questions offered after an answer; every one reuses a page label. */
const RELATED = {
  experience: ['projects', 'skills'],
  projects: ['repos', 'contact'],
  recommend: ['projects', 'repos'],
  repos: ['projects', 'contact'],
  skills: ['projects', 'credentials'],
  credentials: ['education', 'skills'],
  education: ['credentials', 'projects'],
  languages: ['contact', 'skills'],
  contact: ['cv', 'projects'],
  availability: ['contact', 'cv'],
  location: ['contact', 'experience'],
  cv: ['contact', 'experience'],
  extras: ['experience', 'projects'],
  about: ['experience', 'projects'],
}

const FOLLOW_LABEL = {
  experience: 'nav.experience',
  projects: 'nav.projects',
  repos: 'chat.repos',
  skills: 'nav.skills',
  education: 'nav.education',
  credentials: 'nav.credentials',
  contact: 'nav.contact',
  cv: 'hero.ctaCv',
  extras: 'extras.title',
}

/** Content intents first so a one-word tie never resolves to small talk. */
const ORDER = [
  'recommend',
  'depth',
  'projects',
  'repos',
  'experience',
  'skills',
  'education',
  'credentials',
  'languages',
  'contact',
  'availability',
  'location',
  'cv',
  'extras',
  'about',
  'greeting',
  'thanks',
]

const MIN_SCORE = 1

/** Punctuation-free, single-spaced form for whole-phrase matching. */
export function phraseSpace(input) {
  return ` ${normalizeText(input)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `
}

/**
 * What is left of a question once the matched name is removed.
 * An empty (or one-word) remainder means the name was the subject, not a coincidence:
 * "Live In Mars" also contains "live", which otherwise looks like a location question.
 */
function restContent(alias, text) {
  const rest = phraseSpace(text).replace(` ${alias} `, ' ')
  const words = new Set()
  for (const token of tokenize(rest)) {
    if (STOPWORDS.has(token.raw)) continue
    for (const variant of token.variants) {
      if (variant.length > 1 && !STOPWORDS.has(variant)) words.add(variant)
    }
  }
  return words
}

function intentScore(spec, haystack, tokens) {
  let score = 0
  for (const phrase of spec.strong) {
    const p = phraseSpace(phrase).trim()
    if (p && haystack.includes(` ${p} `)) score += 2 + p.split(' ').length
  }
  for (const word of spec.words) {
    const w = normalizeText(word)
    if (!w) continue
    if (tokens.has(w)) {
      score += 1.2
      continue
    }
    let fuzzy = 0
    for (const token of tokens) {
      if (token.length < 3) continue
      if (w.length >= 4 && token.length >= 4 && (token.startsWith(w) || w.startsWith(token))) fuzzy = Math.max(fuzzy, 0.8)
      else if (token.length > 3 && w.length > 3) fuzzy = Math.max(fuzzy, trigramScore(token, w))
    }
    if (fuzzy >= 0.78) score += 0.7
  }
  return score
}

function queryTokens(text, norm) {
  const tokens = new Set()
  for (const token of tokenize(text)) {
    if (STOPWORDS.has(token.raw)) continue
    for (const v of token.variants) if (v && !STOPWORDS.has(v)) tokens.add(v)
  }
  for (const token of Array.from(tokens)) {
    if (ARABIC.test(token)) {
      const fixed = repairArabic(token)
      if (fixed !== token) tokens.add(fixed)
    }
  }
  // The whole normalised string also helps phrase matching for scripts without spaces.
  if (norm) tokens.add(norm)
  return tokens
}

/* -------------------------------- answers --------------------------------- */

function base(intent, detected) {
  return { intent, detected, title: null, body: null, items: [], links: [], source: null, followUps: [] }
}

export function createAssistant({ t, lang }) {
  const docs = sectionDocs(t, lang)
  const projectDocs = PROJECTS.map((p) => ({ id: p.id, text: projectDoc(p, t) }))
  const entities = buildEntities(t, (item) => dates(item, lang, t), (iso) => formatMonth(iso, lang))
  const byId = new Map(entities.map((entity) => [entity.id, entity]))
  // Tags are index-only: they let 'security' or 'kpi' find a passage that describes the work
  // without using those words. The quoted text is always the CV's own words. The full text
  // is searchable too, which is how a passage with no hand-written tags is found at all.
  const cvTagDocs = cvTagIndex()
  const cvDocs = cvIndex()
  const chunkById = new Map(CV_CHUNKS.map((chunk) => [chunk.id, chunk]))
  const contactLinks = [
    { label: PROFILE.email, href: `mailto:${PROFILE.email}` },
    { label: PROFILE.phone, href: `tel:${PROFILE.phoneHref}` },
    { label: PROFILE.linkedinLabel, href: PROFILE.linkedin, external: true },
    { label: PROFILE.githubLabel, href: PROFILE.github, external: true },
  ]

  /** Demo and repository links for one project; compact labels keep long lists scannable. */
  function projectLinks(project, compact = false) {
    const links = []
    if (project.demo) {
      links.push({
        label: compact ? t('chat.linkDemo', { name: project.title }) : t('proj.open'),
        href: project.demo,
        external: true,
      })
    }
    if (project.repo) {
      links.push({
        label: compact ? t('chat.linkRepo', { name: project.title }) : t('proj.repo'),
        href: project.repo,
        external: true,
      })
    }
    return links
  }

  function projectsOverview(detected) {
    const out = base('projects', detected)
    out.title = t('proj.title')
    out.items = PROJECTS.map((p) => ({
      label: p.title,
      detail: `${t(`proj.${p.id}.blurb`)} · ${p.stack.join(' · ')}`,
    }))
    out.links = PROJECTS.flatMap((p) => projectLinks(p, true))
    return out
  }

  function repositories(detected) {
    const out = base('repos', detected)
    out.title = t('chat.repos')
    const listed = PROJECTS.filter((p) => p.repo)
    out.items = listed.map((p) => ({ label: p.title, detail: p.stack.join(' · ') }))
    out.links = listed.map((p) => ({
      label: t('chat.linkRepo', { name: p.title }),
      href: p.repo,
      external: true,
    }))
    out.links.push({ label: PROFILE.githubLabel, href: PROFILE.github, external: true })
    return out
  }

  function recommend(text, detected) {
    const scored = rankDocuments(text, projectDocs)
    const best = scored[0]
    if (!best || best.score <= 0) return projectsOverview(detected)
    const project = PROJECTS.find((p) => p.id === best.id)
    if (!project) return projectsOverview(detected)
    const out = base('recommend', detected)
    out.title = t('chat.match', { name: project.title })
    out.body = t(`proj.${project.id}.blurb`)
    out.items = [{ label: kindLabel(project.kind, t), detail: project.stack.join(' · ') }]
    out.links = projectLinks(project)
    return withFollowUps(out, text, project.id)
  }

  /**
   * A CV passage, chosen by chunk id, entity, section, or (last) the whole corpus.
   * Returns null when there is nothing to quote, so the caller can fall back.
   *
   * `limit` is how many passages may be quoted: two by default (a passage plus its context),
   * more for a topic that is a list in the CV itself, such as the interests.
   */
  function quoteCV(entity, text, detected, section, chunkId, limit = 2) {
    let pool = CV_CHUNKS
    if (chunkId && chunkById.has(chunkId)) pool = [chunkById.get(chunkId)]
    else if (entity) pool = CV_CHUNKS.filter((chunk) => entity.chunks.includes(chunk.id))
    else if (section) {
      const scoped = CV_CHUNKS.filter((chunk) => chunk.section === section)
      // A section-level "more detail" (no named thing) should lead with the passage the
      // downloadable CV prints, not with a passage that happens to contain the section word.
      const pageChunks = scoped.filter((chunk) => chunk.doc !== 'long')
      if (pageChunks.length) pool = pageChunks
      else if (scoped.length) pool = scoped
    }
    if (!pool.length) return null

    let picked = pool
    if (pool.length > 1) {
      const ranked = rankBM25(
        text,
        pool.map((chunk) => ({ id: chunk.id, text: cvIndexText(chunk) })),
      ).filter((doc) => doc.score > 0)
      picked = ranked.length ? ranked.slice(0, limit).map((doc) => chunkById.get(doc.id)).filter(Boolean) : pool.slice(0, limit)
    }

    const lead = picked[0]
    const leadEntity = lead && lead.entities.length ? byId.get(lead.entities[0]) : null
    const out = base('depth', detected)
    out.title = entity ? entity.label : leadEntity ? leadEntity.label : t(SECTION_TITLE[(lead && lead.section) || section] || 'chat.depth')
    out.body = picked.map((chunk) => chunk.text).join(' ')
    // A passage from the long edition has no page in the two-page PDF, so it is labelled
    // by document rather than by a page number that would point at the wrong page.
    out.source =
      lead.doc === 'long'
        ? { page: null, label: t('chat.cv.detail') }
        : { page: lead.page, label: t('chat.cv.source', { page: lead.page }) }
    out.links = [{ label: t('hero.ctaCv'), href: PROFILE.cv, external: false }]
    return out
  }

  /** One named thing, answered in the visitor's language from the page's own keys. */
  function entityCard(entity, text, detected, alias) {
    // A certificate is a name and a date on the page; the CV says what it actually covered.
    if (entity.kind === 'cert' && entity.chunks.length) {
      const quoted = quoteCV(entity, text, detected)
      if (quoted) return quoted
    }
    // A topic the page never prints (the beam, the interests, the soft skills) has only the
    // CV to answer with. It is quoted in its own words and labelled as CV detail. When the
    // name was the whole question ("your interests"), every passage in the topic is worth
    // quoting; when it added a detail ("the beam's weight"), only the matching ones are.
    if (entity.kind === 'cv' && entity.chunks.length) {
      const named = !alias || restContent(alias, text).size === 0
      const quoted = quoteCV(entity, named ? '' : text, detected, null, null, entity.limit || 2)
      if (quoted) return quoted
    }
    const out = base(entity.intent, detected)
    out.title = entity.label
    out.body = entity.detail
    out.links = projectLinks(entity)
    return withFollowUps(out, text, entity.id)
  }

  /** Offer the CV passage when one exists, then the next useful sections. */
  function withFollowUps(out, text, entityId) {
    if (out.source) return out
    const section = out.intent
    const entity = entityId ? byId.get(entityId) : null
    const hasCV = entity ? entity.chunks.length > 0 : CV_CHUNKS.some((chunk) => chunk.section === section)
    if (hasCV) {
      out.followUps.push({
        label: t('chat.depth'),
        plan: { intent: 'depth', entityId: entity ? entity.id : null, section: entity ? null : section, query: text || '' },
      })
    }
    for (const id of RELATED[section] || []) {
      if (out.followUps.some((followUp) => followUp.plan.intent === id)) continue
      out.followUps.push({
        label: t(FOLLOW_LABEL[id]),
        plan: { intent: id, query: '' },
      })
    }
    return out
  }

  function answerIntent(intent, detected, text = '', options = {}) {
    const entity = options.entityId ? byId.get(options.entityId) : null
    if (intent === 'depth') {
      let chunkId = options.chunkId || null
      let section = options.section || null
      // A bare "more detail" still knows what it is about: the CV's own topic tags first
      // ("security", "kpi", "perlin"), then the section named in the question, then the
      // page section it points at. Each beats quoting whichever passage comes first.
      if (!entity && !chunkId && !section) {
        const tagHit = retrieve(text, cvTagDocs)
        if (tagHit) chunkId = tagHit.id
        else {
          const haystack = phraseSpace(text)
          const tokens = queryTokens(text, normalizeText(text))
          const hasChunks = (id) => CV_CHUNKS.some((chunk) => chunk.section === id)
          let named = null
          let namedScore = MIN_SCORE
          for (const id of ORDER) {
            if (id === 'depth' || id === 'recommend' || id === 'about' || id === 'greeting' || id === 'thanks') continue
            const score = intentScore(INTENTS[id], haystack, tokens)
            if (score >= namedScore && hasChunks(id)) {
              namedScore = score
              named = id
            }
          }
          if (named) section = named
          else {
            const pageHit = retrieve(text, docs)
            if (pageHit && hasChunks(pageHit.id)) section = pageHit.id
          }
        }
      }
      const quoted = quoteCV(entity, text, detected, section, chunkId)
      if (quoted) return quoted
      const empty = base('depth', detected)
      empty.body = t('chat.noMatch')
      return empty
    }

    const out = base(intent, detected)
    switch (intent) {
      case 'projects':
        return withFollowUps(projectsOverview(detected), text)
      case 'repos':
        return withFollowUps(repositories(detected), text)
      case 'recommend':
        return text ? recommend(text, detected) : withFollowUps(projectsOverview(detected), text)
      case 'experience':
        out.title = t('exp.title')
        out.items = EXPERIENCE.map((job) => ({
          label: `${t(`exp.${job.id}.role`)} · ${job.org}`,
          detail: `${dates(job, lang, t)} · ${t(`exp.${job.id}.summary`)}`,
        }))
        return withFollowUps(out, text)
      case 'skills':
        out.title = t('skills.title')
        out.items = SKILL_GROUPS.map((g) => ({
          label: t(g.label),
          detail: g.items.map((i) => (i.k ? t(i.k) : i.n)).join(' · '),
        }))
        return withFollowUps(out, text)
      case 'education':
        out.title = t('edu.title')
        out.items = EDUCATION.map((e) => ({
          label: `${t(e.degreeKey)} · ${e.school}`,
          detail: `${dates(e, lang, t)} · ${t(e.place)}`,
        }))
        return out
      case 'credentials':
        out.title = t('cred.title')
        out.items = CERTIFICATIONS.map((c) => ({
          label: `${c.name} · ${c.issuer}`,
          detail: formatMonth(c.date, lang),
        }))
        return withFollowUps(out, text)
      case 'languages':
        out.title = t('langs.title')
        out.items = SPOKEN.map((s) => ({ label: languageName(s.code, lang), detail: t(s.level) }))
        return withFollowUps(out, text)
      case 'contact':
        out.title = t('contact.title')
        out.body = t('contact.lede')
        out.items = [{ label: t('place.cairo'), detail: PROFILE.email }]
        out.links = contactLinks
        return withFollowUps(out, text)
      case 'availability':
        out.title = t('hero.available')
        out.body = t('contact.lede')
        out.links = contactLinks.slice(0, 2)
        return withFollowUps(out, text)
      case 'location':
        out.title = t('contact.location')
        out.body = `${t('place.cairo')} · ${EDUCATION[0] ? EDUCATION[0].school : ''}`.replace(/ · $/, '')
        return withFollowUps(out, text)
      case 'cv':
        out.title = t('hero.ctaCv')
        out.body = t('contact.lede')
        out.links = [{ label: t('hero.ctaCv'), href: PROFILE.cv, external: false }]
        return withFollowUps(out, text)
      case 'extras':
        out.title = t('extras.title')
        out.items = EXTRAS.map((x) => ({
          label: `${t(`extras.${x.id}.role`)} · ${x.org}`,
          detail: `${dates(x, lang, t)} · ${t(`extras.${x.id}.note`)}`,
        }))
        return withFollowUps(out, text)
      case 'about':
        out.title = t('hero.eyebrow')
        out.body = t('hero.lede')
        return withFollowUps(out, text)
      case 'greeting':
        out.body = t('chat.greeting')
        return out
      case 'thanks':
        out.body = t('chat.thanks')
        return out
      default:
        return out
    }
  }

  /** Longest alias wins, so "machine learning specialization" beats "training". */
  function resolveEntity(text) {
    const haystack = phraseSpace(text)
    for (const entity of entities) {
      for (const alias of entity.aliases) {
        if (haystack.includes(` ${alias} `)) return { entity, alias }
      }
    }
    // Arabic writes the article and the possessive onto the word, so "اهتماماتك" is the same
    // topic as "الاهتمامات". Comparing word families keeps a topic reachable without listing
    // the forms a visitor might type; a phrase of two words matches when every word does.
    const words = haystack.trim().split(' ').filter(Boolean)
    for (const entity of entities) {
      for (const alias of entity.aliases) {
        if (!ARABIC.test(alias)) continue
        const family = alias.split(' ').filter(Boolean).map(stemArabic)
        if (!family.length || family.some((stem) => stem.length < 3)) continue
        if (family.every((stem) => words.some((word) => ARABIC.test(word) && stemArabic(word) === stem))) {
          return { entity, alias: null }
        }
      }
    }
    return null
  }

  /** Best passage for a query, or null when it shares nothing with the corpus. */
  function retrieve(query, source) {
    const ranked = rankBM25(query, source).filter((doc) => doc.shared.length > 0)
    return ranked[0] || null
  }

  /**
   * The CV passage a question is actually about.
   *
   * Two shares must agree: the passage has to contain at least half of the question's content
   * words, and those words have to carry at least half of the question's information. That
   * second test is what stops a common word from pulling a passage that is not about it:
   * "which school did you go to" shares only "school" with the TEDx passage, and "school"
   * is everywhere, so the TEDx passage is not the answer. No hand-written keyword is needed:
   * each passage's own words are the index.
   */
  function retrieveCV(query) {
    const ranked = rankBM25(query, cvDocs)
    const hit = ranked[0]
    if (!hit || !hit.shared.length) return null
    if (hit.coverage < 0.5 || hit.weighted < 0.5) return null
    return hit
  }

  /** Generic openers ("tell me about…") lose to a passage that actually names the subject. */
  const SECTIONAL = new Set(['projects', 'experience', 'skills', 'education', 'credentials', 'languages', 'contact', 'availability', 'location', 'cv'])

  /** Content words in the question, ignoring the function words intents are built from. */
  function contentCount(text) {
    let n = 0
    for (const token of tokenize(text)) if (!STOPWORDS.has(token.raw)) n++
    return n
  }

  function answer(text) {
    const detected = detectLanguage(text)
    const norm = normalizeText(text).trim()
    if (!norm) {
      const empty = base('none', detected)
      empty.body = t('chat.noMatch')
      return empty
    }

    const haystack = phraseSpace(text)
    const tokens = queryTokens(text, norm)
    const match = resolveEntity(text)

    let bestId = null
    let bestScore = 0
    for (const id of ORDER) {
      const score = intentScore(INTENTS[id], haystack, tokens)
      if (score > bestScore) {
        bestScore = score
        bestId = id
      }
    }
    const strong = bestId && bestScore >= MIN_SCORE

    // The recommender answers with a ranked project, never with one named card.
    if (strong && bestId === 'recommend') return recommend(text, detected)

    // "How did you build the visualiser" lands on the CV passage for that thing.
    if (match && strong && bestId === 'depth') return answerIntent('depth', detected, text, { entityId: match.entity.id })

    // A named thing answers as itself unless the rest of the question is a competing topic.
    // "What did you do at Live In Mars?" contains "live", which alone reads as a location
    // question; the name is what the visitor is asking about. Up to two other content words
    // ("did you build anything with hydrogen") still leave the name as the subject.
    if (match && (!strong || bestId === match.entity.intent || (match.alias ? restContent(match.alias, text).size : 0) <= 2)) {
      return entityCard(match.entity, text, detected, match.alias)
    }

    // A weak section match ("work under pressure" is only the word "work") loses to a CV
    // passage that shares the actual subject. A one-word section question ("skills") does
    // not: there the section itself is what the visitor asked for.
    if (strong && bestScore < 3 && !match && !(contentCount(text) <= 1 && SECTIONAL.has(bestId))) {
      const cvHit = retrieveCV(text)
      if (cvHit) return answerIntent('depth', detected, text, { chunkId: cvHit.id })
    }

    if (strong) {
      if (bestId === 'depth') return answerIntent('depth', detected, text)
      return answerIntent(bestId, detected, text)
    }

    // Retrieval: the CV's own words first (that is where the detail the page leaves out
    // lives), then one document per page section, then the curated topic vocabulary.
    const cvText = retrieveCV(text)
    if (cvText) return answerIntent('depth', detected, text, { chunkId: cvText.id })

    const pageHit = retrieve(text, docs)
    if (pageHit) return answerIntent(pageHit.id, detected, text)

    const cvHit = retrieve(text, cvTagDocs)
    if (cvHit) return answerIntent('depth', detected, text, { chunkId: cvHit.id })

    const miss = base('none', detected)
    miss.body = t('chat.noMatch')
    return miss
  }

  const suggestions = [
    { intent: 'experience', label: t('nav.experience') },
    { intent: 'projects', label: t('nav.projects') },
    { intent: 'repos', label: t('chat.repos') },
    { intent: 'skills', label: t('nav.skills') },
    { intent: 'education', label: t('nav.education') },
    { intent: 'contact', label: t('nav.contact') },
  ]

  return {
    answer,
    answerIntent,
    suggestions,
    detectLanguage,
    entities,
    resolveEntity: (text) => resolveEntity(text)?.entity || null,
  }
}
