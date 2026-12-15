/*
 * The on-device assistant.
 *
 * Everything it can say is derived from this site's own data and translations:
 * no backend, no network, no model download. Three cheap layers decide an answer:
 *
 *   1. Intent match - multilingual keyword/stem scoring with franco-Arabic and
 *      one-edit Arabic repair (src/nlp.js, src/langid.js).
 *   2. Project recommender - TF-IDF + cosine similarity over the project cards,
 *      so "which project fits audio?" ranks by the words the visitor used.
 *   3. Retrieval fallback - the same ranker over one document per section, so
 *      unusual phrasing can still land on the right part of the CV.
 *
 * Answers reuse the page's translation keys, which is why the assistant speaks
 * every site language without a second translation set.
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
import { detectLanguage, repairArabic } from './langid.js'
import { normalizeText, rankDocuments, tokenize, trigramScore, STOPWORDS } from './nlp.js'

/* ------------------------------- utilities -------------------------------- */

const ARABIC = /[\u0600-\u06FF]/

function dates(item, lang, t) {
  const start = formatMonth(item.start, lang)
  const end = item.end ? formatMonth(item.end, lang) : t('ui.present')
  return start === end ? start : `${start} — ${end}`
}

function kindLabel(kind, t) {
  return t(`proj.filter${kind.charAt(0).toUpperCase()}${kind.slice(1)}`)
}

function projectDoc(p, t) {
  const bullets = Array.from({ length: p.bullets || 0 }, (_, i) => t(`proj.${p.id}.b${i + 1}`))
  return [p.title, p.context, p.kind, kindLabel(p.kind, t), ...(p.stack || []), t('proj.title'), t(`proj.${p.id}.blurb`), ...bullets]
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

/* --------------------------------- intents -------------------------------- */

const INTENTS = {
  projects: {
    strong: ['your projects', 'his projects', 'what has he built', 'what have you built', 'which projects', 'project portfolio', 'مشاريعك', 'مشاريعه', 'ايه المشاريع', 'المشاريع بتاعته'],
    words: ['project', 'projects', 'built', 'build', 'portfolio', 'game', 'visualizer', 'visualiser', 'platformer', 'arduino', 'مشروع', 'مشاريع', 'بني', 'بنيت', 'عملت', 'سويت', 'm4ro3', 'mashro3', 'm4aree3', 'masharee3', 'projekte', 'projekt', 'proyecto', 'proyectos', 'projet', 'projets', 'progetto', 'progetti', 'projeto', 'projetos', 'projecten'],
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
  recommend: {
    strong: ['which project', 'what project', 'best project', 'project fits', 'project is best', 'recommend a project', 'suggest a project', 'suitable project', 'project for', 'انسب مشروع', 'افضل مشروع', 'مشروع يناسب', 'ترشح لي', 'رشح لي'],
    words: ['recommend', 'recommendation', 'suggest', 'suggestion', 'suitable', 'fits', 'fit', 'match', 'يناسب', 'يناسبني', 'مناسب', 'انسب', 'افضل', 'ترشح', 'رشح', 'yensab', 'ansab', 'afdal', 'empfiehl', 'passend', 'empfehlen', 'recomendar', 'recomienda', 'recommander', 'recommandez', 'consiglia', 'aanbevelen'],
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

/** Content intents first so a one-word tie never resolves to small talk. */
const ORDER = ['projects', 'experience', 'skills', 'education', 'credentials', 'languages', 'contact', 'availability', 'location', 'cv', 'extras', 'about', 'recommend', 'greeting', 'thanks']

const MIN_SCORE = 1
const RETRIEVAL_MIN = 0.18

/** Punctuation-free, single-spaced form for whole-phrase matching. */
export function phraseSpace(input) {
  return ` ${normalizeText(input)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `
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
  for (const token of tokenize(text)) for (const v of token.variants) if (v && !STOPWORDS.has(v)) tokens.add(v)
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
  return { intent, detected, title: null, body: null, items: [], links: [] }
}

export function createAssistant({ t, lang }) {
  const docs = sectionDocs(t, lang)
  const projectDocs = PROJECTS.map((p) => ({ id: p.id, text: projectDoc(p, t) }))
  const contactLinks = [
    { label: PROFILE.email, href: `mailto:${PROFILE.email}` },
    { label: PROFILE.phone, href: `tel:${PROFILE.phoneHref}` },
    { label: PROFILE.linkedinLabel, href: PROFILE.linkedin, external: true },
    { label: PROFILE.githubLabel, href: PROFILE.github, external: true },
  ]

  function projectsOverview(detected) {
    const out = base('projects', detected)
    out.title = t('proj.title')
    out.items = PROJECTS.map((p) => ({
      label: p.title,
      detail: `${t(`proj.${p.id}.blurb`)} · ${p.stack.join(' · ')}`,
    }))
    out.links = PROJECTS.filter((p) => p.demo).map((p) => ({ label: p.title, href: p.demo, external: true }))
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
    if (project.demo) out.links = [{ label: t('proj.open'), href: project.demo, external: true }]
    return out
  }

  function answerIntent(intent, detected, text = '') {
    const out = base(intent, detected)
    switch (intent) {
      case 'projects':
        return projectsOverview(detected)
      case 'recommend':
        return text ? recommend(text, detected) : projectsOverview(detected)
      case 'experience':
        out.title = t('exp.title')
        out.items = EXPERIENCE.map((job) => ({
          label: `${t(`exp.${job.id}.role`)} · ${job.org}`,
          detail: `${dates(job, lang, t)} · ${t(`exp.${job.id}.summary`)}`,
        }))
        return out
      case 'skills':
        out.title = t('skills.title')
        out.items = SKILL_GROUPS.map((g) => ({
          label: t(g.label),
          detail: g.items.map((i) => (i.k ? t(i.k) : i.n)).join(' · '),
        }))
        return out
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
        return out
      case 'languages':
        out.title = t('langs.title')
        out.items = SPOKEN.map((s) => ({ label: languageName(s.code, lang), detail: t(s.level) }))
        return out
      case 'contact':
        out.title = t('contact.title')
        out.body = t('contact.lede')
        out.items = [{ label: t('place.cairo'), detail: PROFILE.email }]
        out.links = contactLinks
        return out
      case 'availability':
        out.title = t('hero.available')
        out.body = t('contact.lede')
        out.links = contactLinks.slice(0, 2)
        return out
      case 'location':
        out.title = t('contact.location')
        out.body = `${t('place.cairo')} · ${EDUCATION[0] ? EDUCATION[0].school : ''}`.replace(/ · $/, '')
        return out
      case 'cv':
        out.title = t('hero.ctaCv')
        out.body = t('contact.lede')
        out.links = [{ label: t('hero.ctaCv'), href: PROFILE.cv, external: false }]
        return out
      case 'extras':
        out.title = t('extras.title')
        out.items = EXTRAS.map((x) => ({
          label: `${t(`extras.${x.id}.role`)} · ${x.org}`,
          detail: `${dates(x, lang, t)} · ${t(`extras.${x.id}.note`)}`,
        }))
        return out
      case 'about':
        out.title = t('hero.eyebrow')
        out.body = t('hero.lede')
        return out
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

  function answer(text) {
    const detected = detectLanguage(text)
    const norm = normalizeText(text).trim()
    const haystack = phraseSpace(text)
    const tokens = queryTokens(text, norm)

    let bestId = null
    let bestScore = 0
    for (const id of ORDER) {
      const score = intentScore(INTENTS[id], haystack, tokens)
      if (score > bestScore) {
        bestScore = score
        bestId = id
      }
    }

    if (bestId && bestScore >= MIN_SCORE) {
      if (bestId === 'recommend') return recommend(text, detected)
      return answerIntent(bestId, detected)
    }

    // Retrieval fallback: the right section can still be found from content words.
    // Coverage matters as much as cosine: five shared terms beat three in a short doc.
    const ranked = rankDocuments(text, docs)
      .map((doc) => ({ ...doc, rank: doc.score * (1 + 0.07 * doc.shared.length) }))
      .sort((a, b) => b.rank - a.rank)
    const hit = ranked[0]
    if (hit && hit.rank >= RETRIEVAL_MIN) return answerIntent(hit.id, detected)

    const miss = base('none', detected)
    miss.body = t('chat.noMatch')
    return miss
  }

  const suggestions = [
    { intent: 'experience', label: t('nav.experience') },
    { intent: 'projects', label: t('nav.projects') },
    { intent: 'skills', label: t('nav.skills') },
    { intent: 'contact', label: t('nav.contact') },
  ]

  return { answer, answerIntent, suggestions, detectLanguage }
}
