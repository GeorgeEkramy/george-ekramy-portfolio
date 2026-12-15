import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Award,
  AlertTriangle,
  Check,
  Contrast,
  Copy,
  Download,
  Github,
  Linkedin,
  Mail,
  MapPin,
  Moon,
  Phone,
  Send,
  Sun,
  UserPlus,
} from 'lucide-react'
import { initMotion, motion, setMotionOff, syncSend } from './motion.js'
import { LANGUAGES, formatMonth, languageName, useI18n } from './i18n.jsx'
import {
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCE,
  EXTRAS,
  PROFILE,
  PROJECTS,
  SECTIONS,
  SKILL_GROUPS,
  SPOKEN,
} from './data.js'

// The assistant (NLP + model) is split out so it never delays first paint.
const ChatPanel = lazy(() => import('./ChatPanel.jsx'))

/* ---------------------------- helpers & hooks ---------------------------- */

function readStored(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* ignore blocked storage */
  }
}

export const THEME_ORDER = ['light', 'dark', 'oled']
const THEME_COLOR = { light: '#F5F5F7', dark: '#161618', oled: '#000000' }

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const stored = readStored('ge-theme')
    if (THEME_ORDER.includes(stored)) return stored
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  })
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', THEME_COLOR[theme])
  }, [theme])
  const toggle = useCallback(() => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]
    writeStored('ge-theme', next)
    setTheme(next)
    syncSend({ t: 'theme', v: next }) // other open tabs follow (BroadcastChannel, no network)
  }, [theme])
  useEffect(() => {
    const onSync = (e) => {
      if (e.detail.t === 'theme' && THEME_ORDER.includes(e.detail.v)) setTheme(e.detail.v)
    }
    window.addEventListener('ge:sync', onSync)
    return () => window.removeEventListener('ge:sync', onSync)
  }, [])
  return [theme, toggle]
}

/** Pauses ambient decoration while it is out of view: calmer reading, less battery. */
function useAmbientPause() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined
    const els = Array.from(document.querySelectorAll('.aurora, .art'))
    if (!els.length) return undefined
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.toggleAttribute('data-paused', !e.isIntersecting)),
      { rootMargin: '140px 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
}

/** Adds .is-visible to [data-reveal] elements as they scroll into view. */
function useReveal(deps) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('[data-reveal]:not(.is-visible)'))
    if (!els.length) return undefined
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'))
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [deps])
}

function useActiveSection() {
  const [active, setActive] = useState('')
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id)
        })
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )
    SECTIONS.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])
  return active
}

function useScrollProgress() {
  const ref = useRef(null)
  useEffect(() => {
    let raf = 0
    const hero = document.querySelector('.hero')
    const update = () => {
      raf = 0
      if (hero) hero.style.setProperty('--sy', String(Math.min(window.scrollY, 1400)))
      const el = ref.current
      if (!el) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      el.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])
  return ref
}

/** Cursor spotlight + gentle tilt for fine-pointer devices only. */
function useSpotlight() {
  const onMove = useCallback((e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    el.style.setProperty('--mx', `${x}px`)
    el.style.setProperty('--my', `${y}px`)
    if (el.dataset.tilt) {
      el.style.setProperty('--rx', `${((y / r.height) * 2 - 1) * -3}deg`)
      el.style.setProperty('--ry', `${((x / r.width) * 2 - 1) * 3}deg`)
    }
  }, [])
  const onLeave = useCallback((e) => {
    e.currentTarget.style.setProperty('--rx', '0deg')
    e.currentTarget.style.setProperty('--ry', '0deg')
  }, [])
  const onDown = useCallback((e) => {
    if (e.pointerType === 'mouse') return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
    el.classList.add('is-touch')
    window.setTimeout(() => el.classList.remove('is-touch'), 650)
  }, [])
  return { onPointerMove: onMove, onPointerLeave: onLeave, onPointerDown: onDown }
}

/** Counts up to `to` once it scrolls into view (instant when motion is reduced). */
function Counter({ to, label }) {
  const { lang } = useI18n()
  const ref = useRef(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    const el = ref.current
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!el || reduce || !('IntersectionObserver' in window)) {
      setN(to)
      return undefined
    }
    let raf = 0
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (now) => {
        // rAF's timestamp can predate the effect's t0 by a fraction of a frame; without
        // the lower clamp the eased value goes slightly negative and formats as "-0".
        const k = Math.min(1, Math.max(0, (now - t0) / 800))
        setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [to])
  return (
    <li className="counter" ref={ref}>
      <b>{n.toLocaleString(lang)}</b>
      <span>{label}</span>
    </li>
  )
}

export function range(start, end, lang, t) {
  const a = formatMonth(start, lang)
  if (!end) return `${a} — ${t('ui.present')}`
  if (end === start) return a
  return `${a} — ${formatMonth(end, lang)}`
}

/* ------------------------------ small pieces ----------------------------- */

function Words({ text, base = 0 }) {
  const words = text.split(' ')
  return words.map((w, i) => (
    <span className="word" key={`${w}-${i}`}>
      <span className="word-in" style={{ '--i': base + i }}>
        {w}
        {i < words.length - 1 ? '\u00A0' : ''}
      </span>
    </span>
  ))
}

function SectionHead({ id, index, kicker, title, lede }) {
  return (
    <header className="section-head" data-reveal>
      <p className="kicker">
        <span className="kicker-idx">{String(index).padStart(2, '0')}</span>
        {kicker}
      </p>
      <h2 id={`${id}-title`} className="section-title">
        {title}
      </h2>
      {lede ? <p className="section-lede">{lede}</p> : null}
    </header>
  )
}

function Chips({ items }) {
  return (
    <ul className="chips">
      {items.map((s) => (
        <li key={s} className="chip">
          {s}
        </li>
      ))}
    </ul>
  )
}

/* -------------------------------- header --------------------------------- */

/** Three theme glyphs share one box; the next one rolls in as the current one rolls out. */
function ThemeGlyph({ theme }) {
  const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'oled' : 'light'
  return (
    <span className="theme-glyph" aria-hidden="true">
      <Moon size={18} data-on={next === 'dark' ? '1' : '0'} />
      <Contrast size={18} data-on={next === 'oled' ? '1' : '0'} />
      <Sun size={18} data-on={next === 'light' ? '1' : '0'} />
    </span>
  )
}

function Header({ theme, onTheme, active }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const toggleRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const menu = menuRef.current
    menu?.querySelector('a[href]')?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (e.key !== 'Tab') return
      const items = [toggleRef.current, ...(menu ? Array.from(menu.querySelectorAll('a[href], button:not([disabled])')) : [])].filter(Boolean)
      if (!items.length) return
      const i = items.indexOf(document.activeElement)
      if (e.shiftKey && i <= 0) {
        e.preventDefault()
        items[items.length - 1].focus()
      } else if (!e.shiftKey && (i === -1 || i === items.length - 1)) {
        e.preventDefault()
        items[0].focus()
      }
    }

    const onResize = () => {
      if (window.innerWidth >= 1040) setOpen(false)
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  const themeLabel = theme === 'light' ? t('ui.theme.dark') : theme === 'dark' ? t('ui.theme.oled') : t('ui.theme.light')

  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="#home" onClick={() => setOpen(false)}>
          <span className="brand-mark" aria-hidden="true">
            GE
          </span>
          <span className="brand-name">{PROFILE.name}</span>
        </a>
        <nav className="nav" aria-label={t('nav.main')}>
          {SECTIONS.map((id) => (
            <a key={id} href={`#${id}`} className="nav-link" aria-current={active === id ? 'location' : undefined}>
              {t(`nav.${id}`)}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <a className="header-cv" href={PROFILE.cv} download="George_Ekramy_CV.pdf">
            <Download size={16} aria-hidden="true" />
            {t('hero.ctaCv')}
          </a>
          <button type="button" className="icon-btn" onClick={onTheme} aria-label={themeLabel} title={themeLabel}>
            <ThemeGlyph theme={theme} />
          </button>
          <button
            type="button"
            ref={toggleRef}
            className={`icon-btn menu-btn${open ? ' is-open' : ''}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t('nav.close') : t('nav.menu')}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="burger" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>
      <div
        id="mobile-menu"
        ref={menuRef}
        className={`mobile-menu${open ? ' is-open' : ''}`}
        hidden={!open}
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.main')}
      >
        <nav aria-label={t('nav.main')}>
          <a className="mm-cv" href={PROFILE.cv} download="George_Ekramy_CV.pdf" onClick={() => setOpen(false)} style={{ '--i': 0 }}>
            <Download size={20} aria-hidden="true" />
            {t('hero.ctaCv')}
          </a>
          {SECTIONS.map((id, i) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)} aria-current={active === id ? 'location' : undefined} style={{ '--i': i + 1 }}>
              <span className="mm-idx">{String(i + 1).padStart(2, '0')}</span>
              {t(`nav.${id}`)}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}

/* ---------------------------------- hero --------------------------------- */

function Hero() {
  const { t } = useI18n()
  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="aurora" aria-hidden="true">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
      </div>
      <div className="container hero-inner">
        <p className="pill hero-pill">
          <span className="pulse" aria-hidden="true" />
          {t('hero.available')}
        </p>
        <p className="hero-eyebrow">{t('hero.eyebrow')}</p>
        <h1 id="hero-title" className="hero-title">
          <span className="hero-line">
            <Words text={t('hero.titleA')} />
          </span>{' '}
          <span className="hero-line hero-accent">
            <Words text={t('hero.titleB')} base={4} />
          </span>
        </h1>
        <p className="hero-lede">
          {t('hero.lede')}
        </p>
        <p className="print-contact" dir="ltr">
          {PROFILE.email} · {PROFILE.phone} · {PROFILE.linkedinLabel} · {PROFILE.githubLabel} · {t('place.cairo')}
        </p>
        <div className="hero-cta" data-reveal style={{ '--d': '120ms' }}>
          <a className="btn btn-primary btn-lg" href={PROFILE.cv} download="George_Ekramy_CV.pdf">
            <Download size={20} aria-hidden="true" />
            {t('hero.ctaCv')}
          </a>
          <a className="btn btn-ghost" href="#projects">
            {t('hero.ctaWork')}
            <ArrowDown size={18} aria-hidden="true" />
          </a>
        </div>
        <ul className="counters" data-reveal style={{ '--d': '340ms' }}>
          <Counter to={PROJECTS.length} label={t('stat.count.projects')} />
          <Counter to={CERTIFICATIONS.length} label={t('stat.count.certs')} />
          <Counter to={SPOKEN.length} label={t('stat.count.langs')} />
        </ul>
      </div>
    </section>
  )
}

function MotionToggle() {
  const { t } = useI18n()
  useSyncExternalStore((cb) => motion.subscribe(cb), () => motion.snapshot())
  return (
    <button type="button" className="lang-btn motion-toggle" aria-pressed={motion.userOff} onClick={() => setMotionOff(!motion.userOff)}>
      {t('motion.reduce')}
    </button>
  )
}

/* ------------------------------- experience ------------------------------ */

function Experience() {
  const { t, lang } = useI18n()
  const spot = useSpotlight()
  return (
    <section id="experience" className="section" aria-labelledby="experience-title">
      <div className="container">
        <SectionHead id="experience" index={1} kicker={t('nav.experience')} title={t('exp.title')} lede={t('exp.lede')} />
        <ol className="timeline">
          {EXPERIENCE.map((job, i) => (
            <li key={job.id} className={`tl-item${job.featured ? ' is-featured' : ''}`} data-reveal style={{ '--d': `${i * 80}ms` }}>
              <span className="tl-dot" aria-hidden="true" />
              <article className="card spot" {...spot}>
                <div className="card-meta">
                  <time className="mono" dateTime={job.start}>{range(job.start, job.end, lang, t)}</time>
                  <span className="mono muted">{t(job.place)}</span>
                </div>
                <h3 className="card-title">{t(`exp.${job.id}.role`)}</h3>
                <p className="card-org" lang="en">{job.org}</p>
                <p className="card-text">{t(`exp.${job.id}.summary`)}</p>
                <ul className="bullets">
                  {Array.from({ length: job.bullets }, (_, n) => (
                    <li key={n}>{t(`exp.${job.id}.b${n + 1}`)}</li>
                  ))}
                </ul>
                {job.stack.length ? <Chips items={job.stack} /> : null}
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* -------------------------------- education ------------------------------ */

function Education() {
  const { t, lang } = useI18n()
  return (
    <section id="education" className="section" aria-labelledby="education-title">
      <div className="container">
        <SectionHead id="education" index={2} kicker={t('nav.education')} title={t('edu.title')} lede={t('edu.lede')} />
        <div className="edu-grid">
          {EDUCATION.map((e, i) => (
            <article key={e.id} className="card edu-card" data-reveal style={{ '--d': `${i * 90}ms` }}>
              <div className="card-meta">
                <time className="mono" dateTime={e.start}>{range(e.start, e.end, lang, t)}</time>
                <span className="mono muted">{t(e.place)}</span>
              </div>
              <h3 className="card-title">{t(e.degreeKey)}</h3>
              <p className="card-org" lang="en">{e.school}</p>
              {e.coursework ? (
                <>
                  <p className="edu-label">{t('edu.coursework')}</p>
                  <Chips items={e.coursework} />
                </>
              ) : null}
              {e.noteKey ? <p className="card-text">{t(e.noteKey)}</p> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- projects ------------------------------ */

function ProjectArt({ id }) {
  if (id === 'visualizer') {
    return (
      <div className="art art-audio" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} style={{ '--i': i, '--h': 20 + ((i * 37) % 70) }} />
        ))}
      </div>
    )
  }
  return (
    <div className={`art art-${id}`} aria-hidden="true">
      <span className="art-ring r1" />
      <span className="art-ring r2" />
      <span className="art-ring r3" />
    </div>
  )
}

function Projects() {
  const { t, lang } = useI18n()
  const spot = useSpotlight()
  const [filter, setFilter] = useState('all')
  const [announce, setAnnounce] = useState(false)
  useReveal(filter)
  useEffect(() => {
    if (filter === 'all') return undefined
    // A click is an explicit request to see these cards: show them at once instead of
    // waiting for the scroll observer, which may still consider them below the fold.
    const frame = requestAnimationFrame(() => {
      document.querySelectorAll('.project:not([hidden])').forEach((el) => el.classList.add('is-visible'))
    })
    return () => cancelAnimationFrame(frame)
  }, [filter])
  const kinds = [...new Set(PROJECTS.map((p) => p.kind))]
  const kindLabel = (kind) => t(`proj.filter${kind.charAt(0).toUpperCase()}${kind.slice(1)}`)
  const shown = filter === 'all' ? PROJECTS.length : PROJECTS.filter((p) => p.kind === filter).length
  const select = (value) => {
    setFilter(value)
    setAnnounce(true)
  }
  return (
    <section id="projects" className="section" aria-labelledby="projects-title">
      <div className="container">
        <SectionHead id="projects" index={3} kicker={t('nav.projects')} title={t('proj.title')} lede={t('proj.lede')} />
        <div className="project-filters" role="group" aria-label={t('proj.title')}>
          <button type="button" className="filter-btn" aria-pressed={filter === 'all'} onClick={() => select('all')}>
            {t('proj.filterAll')}
          </button>
          {kinds.map((kind) => (
            <button key={kind} type="button" className="filter-btn" aria-pressed={filter === kind} onClick={() => select(kind)}>
              {kindLabel(kind)}
            </button>
          ))}
        </div>
        <p className="sr-only" role="status">
          {announce
            ? t('proj.showing', { n: shown.toLocaleString(lang), total: PROJECTS.length.toLocaleString(lang) })
            : ''}
        </p>
        <div className="project-grid">
          {PROJECTS.map((p, i) => (
            <article
              key={p.id}
              className={`card spot project${p.featured ? ' is-featured' : ''}`}
              data-reveal
              data-tilt="1"
              hidden={filter !== 'all' && p.kind !== filter}
              style={{ '--d': `${(i % 2) * 90}ms` }}
              {...spot}
            >
              <ProjectArt id={p.id} />
              <div className="project-body">
                <div className="card-meta">
                  <span className="mono">{range(p.start, p.end, lang, t)}</span>
                  {p.featured ? <span className="pill pill-sm">{t('proj.featured')}</span> : null}
                </div>
                <h3 className="card-title" lang="en">{p.title}</h3>
                <p className="card-org" dir="auto">
                  {p.context}
                  {p.team ? ` · ${t('proj.ctxCapstone', { n: p.team.toLocaleString(lang) })}` : null}
                  {p.course ? ` · ${t('proj.ctxCourse', { course: p.course })}` : null}
                </p>
                <p className="card-text">{t(`proj.${p.id}.blurb`)}</p>
                <ul className="bullets">
                  {Array.from({ length: p.bullets }, (_, n) => (
                    <li key={n}>{t(`proj.${p.id}.b${n + 1}`)}</li>
                  ))}
                </ul>
                <Chips items={p.stack} />
                {p.demo ? (
                  <a className="link-arrow" href={p.demo} target="_blank" rel="noopener noreferrer">
                    {t('proj.open')}
                    <span className="mono muted link-url" dir="ltr">
                      {p.demoLabel}
                    </span>
                    <ArrowUpRight size={18} className="flip" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------- skills ------------------------------- */

function Skills() {
  const { t } = useI18n()
  return (
    <section id="skills" className="section" aria-labelledby="skills-title">
      <div className="container">
        <SectionHead id="skills" index={4} kicker={t('nav.skills')} title={t('skills.title')} lede={t('skills.lede')} />
        <div className="skill-grid">
          {SKILL_GROUPS.map((g, i) => (
            <div key={g.id} className={`skill-card${g.id === 'ai' ? ' is-primary' : ''}`} data-reveal style={{ '--d': `${i * 70}ms` }}>
              <h3 className="skill-title">{t(g.label)}</h3>
              <Chips items={g.items.map((it) => (it.k ? t(it.k) : it.n))} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- credentials ---------------------------- */

function Credentials() {
  const { t, lang } = useI18n()
  return (
    <section id="credentials" className="section" aria-labelledby="credentials-title">
      <div className="container">
        <SectionHead id="credentials" index={5} kicker={t('nav.credentials')} title={t('cred.title')} lede={t('cred.lede')} />
        <ul className="cred-list">
          {CERTIFICATIONS.map((c, i) => (
            <li key={c.name} className={`cred${c.ai ? ' is-ai' : ''}`} data-reveal style={{ '--d': `${(i % 2) * 70}ms` }}>
              <a
                className="cred-link"
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${c.name}, ${c.issuer}, ${formatMonth(c.date, lang)} — ${t('contact.linkedin')}`}
              >
                <span className="cred-top">
                  <span className="cred-mark" aria-hidden="true"><Award size={20} strokeWidth={1.8} /></span>
                  <span className="cred-go" aria-hidden="true">
                    <ArrowUpRight size={18} className="flip" />
                  </span>
                </span>
                <span className="cred-name" lang="en" aria-hidden="true">{c.name}</span>{' '}
                <span className="cred-issuer" lang="en" aria-hidden="true">{c.issuer}</span>{' '}
                <span className="cred-date mono" aria-hidden="true">{formatMonth(c.date, lang)}</span>
              </a>
            </li>
          ))}
        </ul>

        <div className="extras">
          <div data-reveal>
            <h3 className="mini-title">{t('extras.title')}</h3>
            <ul className="extras-list">
              {EXTRAS.map((x) => (
                <li key={x.id}>
                  <p className="extras-role">{t(`extras.${x.id}.role`)}</p>
                  <p className="card-org">
                    <span lang="en">{x.org}</span> · <time className="mono" dateTime={x.start}>{range(x.start, x.end, lang, t)}</time>
                  </p>
                  <p className="card-text">{t(`extras.${x.id}.note`)}</p>
                </li>
              ))}
            </ul>
          </div>
          <div data-reveal style={{ '--d': '100ms' }}>
            <h3 className="mini-title">{t('langs.title')}</h3>
            <ul className="spoken">
              {SPOKEN.map((s) => (
                <li key={s.code}>
                  <span>{languageName(s.code, lang)}</span>
                  <span className="mono muted">{s.level.startsWith('langs.') ? t(s.level) : s.level}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- contact ------------------------------- */

function CopyButton({ value }) {
  const { t } = useI18n()
  const [done, setDone] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand('copy')
      } catch {
        /* nothing else to try */
      }
      ta.remove()
    }
    setDone(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setDone(false), 1800)
  }
  return (
    <button type="button" className="copy-btn" onClick={copy} aria-label={`${t('contact.copy')}: ${value}`}>
      {done ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      <span aria-live="polite">{done ? t('contact.copied') : t('contact.copy')}</span>
    </button>
  )
}

export const CONTACT_LIMIT = 3
const CONTACT_WINDOW = 15 * 60 * 1000

export function readAttempts() {
  try {
    const raw = JSON.parse(window.localStorage.getItem('ge-contact-attempts') || '[]')
    if (!Array.isArray(raw)) return []
    const now = Date.now()
    // finite timestamps only; a stamp from the future (tampered or clock change) would otherwise count forever
    return raw.filter((stamp) => Number.isFinite(stamp) && now - stamp < CONTACT_WINDOW && now - stamp > -60000)
  } catch {
    return []
  }
}

/**
 * Mailto draft builder. No server, no third-party endpoint: it validates locally, then sets
 * location.href to a prefilled mailto: link. We cannot know whether a mail app handled it, so we never
 * claim success; if the page was not backgrounded shortly after, we show the address with a copy button.
 */
export function ContactForm() {
  const { t } = useI18n()
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [honeypot, setHoneypot] = useState('')
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null) // { kind: 'error' | 'rate' | 'opening' | 'opened' | 'fallback' }
  const timer = useRef(0)
  const cleanup = useRef(null)

  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      cleanup.current?.()
    },
    [],
  )

  const update = (field, value) => {
    setForm((cur) => ({ ...cur, [field]: value }))
    if (errors[field]) setErrors((cur) => ({ ...cur, [field]: undefined }))
  }

  const onSubmit = (event) => {
    event.preventDefault()
    if (honeypot.trim()) return // bots: discard silently, nothing leaves the page

    const next = {}
    if (form.name.trim().length < 2) next.name = t('form.err.name')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = t('form.err.email')
    if (form.message.trim().length < 20) next.message = t('form.err.message')
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      setStatus({ kind: 'error' })
      document.getElementById(`contact-${first}`)?.focus()
      return
    }

    const recent = readAttempts()
    if (recent.length >= CONTACT_LIMIT) {
      setStatus({ kind: 'rate' })
      return
    }
    writeStored('ge-contact-attempts', JSON.stringify([...recent, Date.now()]))

    const name = form.name.trim()
    const subject = encodeURIComponent(t('form.subject', { name }))
    const body = encodeURIComponent(`${form.message.trim()}\n\n${name}\n${form.email.trim()}`)

    // Detect whether a mail app took over (the page loses focus or is hidden shortly after).
    let handled = false
    const mark = () => {
      handled = true
    }
    cleanup.current?.()
    window.addEventListener('blur', mark)
    window.addEventListener('pagehide', mark)
    document.addEventListener('visibilitychange', mark)
    cleanup.current = () => {
      window.removeEventListener('blur', mark)
      window.removeEventListener('pagehide', mark)
      document.removeEventListener('visibilitychange', mark)
    }
    setStatus({ kind: 'opening' })
    window.location.href = `mailto:${PROFILE.email}?subject=${subject}&body=${body}`
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      cleanup.current?.()
      setStatus({ kind: handled ? 'opened' : 'fallback' })
    }, 1800)
  }

  const field = (id, label, extra) => (
    <div className="form-row">
      <label htmlFor={`contact-${id}`} className="field-label">
        {label}
        {id === 'message' ? <span className="field-hint">{t('form.min')}</span> : null}
      </label>
      {extra}
      {errors[id] ? (
        <p id={`contact-${id}-error`} className="field-error">
          {errors[id]}
        </p>
      ) : null}
    </div>
  )

  const common = (id) => ({
    id: `contact-${id}`,
    name: id,
    className: 'field',
    value: form[id],
    onChange: (e) => update(id, e.target.value),
    required: true,
    'aria-invalid': errors[id] ? 'true' : undefined,
    'aria-describedby': errors[id] ? `contact-${id}-error` : undefined,
  })

  return (
    <form className="contact-form" onSubmit={onSubmit} noValidate>
      <h3 className="mini-title">{t('form.title')}</h3>
      <p className="form-note">{t('form.note')}</p>
      <div className="hp" aria-hidden="true">
        <label htmlFor="contact-company">{t('form.honeypot')}</label>
        <input id="contact-company" name="company" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>
      <div className="form-grid">
        {field('name', t('form.name'), <input {...common('name')} autoComplete="name" dir="auto" />)}
        {field('email', t('form.email'), <input {...common('email')} type="email" inputMode="email" autoComplete="email" dir="ltr" />)}
      </div>
      {field('message', t('form.message'), <textarea {...common('message')} rows={5} placeholder={t('form.placeholder')} dir="auto" />)}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary">
          <Send size={18} className="flip" aria-hidden="true" />
          {t('form.send')}
        </button>
      </div>
      <div role="status" aria-live="polite" className="form-status-wrap">
        {status ? (
          <div className={`form-status ${status.kind === 'error' || status.kind === 'rate' || status.kind === 'fallback' ? 'is-warn' : ''}`}>
            {status.kind === 'error' ? <AlertTriangle size={18} aria-hidden="true" /> : null}
            <p>
              {status.kind === 'error' && t('form.err.summary')}
              {status.kind === 'rate' && t('form.rate')}
              {status.kind === 'opening' && t('form.opening')}
              {status.kind === 'opened' && t('form.opened')}
              {status.kind === 'fallback' && t('form.fallback', { email: PROFILE.email })}
            </p>
            {status.kind === 'fallback' || status.kind === 'rate' ? <CopyButton value={PROFILE.email} /> : null}
          </div>
        ) : null}
      </div>
    </form>
  )
}

function Contact() {
  const { t } = useI18n()
  return (
    <section id="contact" className="section contact" aria-labelledby="contact-title">
      <div className="container">
        <div className="contact-panel" data-reveal>
          <p className="kicker">
            <span className="kicker-idx">{String(SECTIONS.indexOf('contact') + 1).padStart(2, '0')}</span>
            {t('nav.contact')}
          </p>
          <h2 id="contact-title" className="contact-title">
            {t('contact.title')}
          </h2>
          <p className="section-lede">{t('contact.lede')}</p>
          <div className="contact-actions">
            <a className="btn btn-primary btn-lg" href={PROFILE.cv} download="George_Ekramy_CV.pdf">
              <Download size={20} aria-hidden="true" />
              {t('hero.ctaCv')}
            </a>
            <a className="btn btn-ghost btn-lg" href="/george-ekramy.vcf" download="George_Ekramy.vcf">
              <UserPlus size={20} aria-hidden="true" />
              {t('contact.saveContact')}
            </a>
          </div>
          <div className="contact-cols">
            <ContactForm />
            <ul className="contact-list">
              <li>
                <Mail size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.email')}</span>
                <a href={`mailto:${PROFILE.email}`} dir="ltr">
                  {PROFILE.email}
                </a>
                <CopyButton value={PROFILE.email} />
              </li>
              <li>
                <Phone size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.phone')}</span>
                <a href={`tel:${PROFILE.phoneHref}`} dir="ltr">
                  {PROFILE.phone}
                </a>
                <CopyButton value={PROFILE.phone} />
              </li>
              <li>
                <Linkedin size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.linkedin')}</span>
                <a href={PROFILE.linkedin} target="_blank" rel="me noopener noreferrer" dir="ltr">
                  {PROFILE.linkedinLabel}
                </a>
              </li>
              <li>
                <Github size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.github')}</span>
                <a href={PROFILE.github} target="_blank" rel="me noopener noreferrer" dir="ltr">
                  {PROFILE.githubLabel}
                </a>
              </li>
              <li>
                <MapPin size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.location')}</span>
                <span>{t('place.cairo')}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------- footer -------------------------------- */

function Footer() {
  const { t, lang, setLang } = useI18n()
  return (
    <footer className="footer">
      <div className="container">
        <section className="lang-switch" id="language" aria-labelledby="lang-title">
          <h2 id="lang-title" className="mini-title">
            {t('footer.chooseLanguage')}
          </h2>
          <ul className="lang-list">
            {LANGUAGES.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  className="lang-btn"
                  lang={l.code}
                  dir={l.dir}
                  aria-pressed={lang === l.code}
                  onClick={() => setLang(l.code)}
                >
                  {l.name}
                </button>
              </li>
            ))}
          </ul>
          <MotionToggle />
        </section>
        <div className="footer-bar">
          <p>
            © {new Date().getFullYear()} · {t('footer.built')}
          </p>
          <a href="#home" className="to-top">
            {t('footer.top')}
          </a>
        </div>
      </div>
    </footer>
  )
}

/* ---------------------------------- root --------------------------------- */

function ToTop() {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  const [atFoot, setAtFoot] = useState(false)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setShow(window.scrollY > 1200)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })

    // The footer bar ends with its own "Back to top" link; hiding the floating one there
    // avoids stacking two targets on top of each other on a phone.
    let io
    const bar = document.querySelector('.footer-bar')
    if (bar && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(([entry]) => setAtFoot(entry.isIntersecting), { threshold: 0.6 })
      io.observe(bar)
    }

    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
      io?.disconnect()
    }
  }, [])
  const visible = show && !atFoot
  return (
    <a
      href="#home"
      className={`to-top-fab${visible ? ' is-on' : ''}`}
      aria-label={t('footer.top')}
      aria-hidden={visible ? undefined : 'true'}
      tabIndex={visible ? 0 : -1}
    >
      <ArrowUp size={20} aria-hidden="true" />
    </a>
  )
}

export default function Portfolio() {
  const [theme, toggleTheme] = useTheme()
  const active = useActiveSection()
  const progress = useScrollProgress()
  const { lang } = useI18n()
  useReveal(lang)
  useAmbientPause()
  useEffect(() => {
    initMotion()
  }, [])

  return (
    <>
      <a className="skip-link" href="#main">
        <SkipLabel />
      </a>
      <div className="progress" aria-hidden="true">
        <span ref={progress} />
      </div>
      <Header theme={theme} onTheme={toggleTheme} active={active} />
      <div className="section-rail" aria-hidden="true">
        {SECTIONS.map((id, i) => (
          <span key={id} className={active === id ? 'is-active' : ''}>
            {String(i + 1).padStart(2, '0')}
          </span>
        ))}
      </div>
      <main id="main">
        <Hero />
        <Experience />
        <Education />
        <Projects />
        <Skills />
        <Credentials />
        <Contact />
      </main>
      <Footer />
      <ToTop />
      <Suspense fallback={null}>
        <ChatPanel />
      </Suspense>
    </>
  )
}

function SkipLabel() {
  const { t } = useI18n()
  return t('nav.skip')
}
