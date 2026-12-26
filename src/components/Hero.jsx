import { ArrowDown, Download } from 'lucide-react'
import { useI18n } from '../i18n.jsx'
import { CERTIFICATIONS, PROFILE, PROJECTS, SKILL_GROUPS, SPOKEN } from '../data.js'
import { Counter } from './ui/Counter.jsx'
import { Words } from './ui/Words.jsx'

/**
 * Decorative floating confetti in the hero aurora. Positions are fixed (not random) so
 * server and client markup match, and the whole layer is hidden from assistive tech.
 */
const JOY_BITS = [
  { i: 0, x: 8, y: 18, s: 10, dur: 9 },
  { i: 1, x: 15, y: 64, s: 14, dur: 11 },
  { i: 2, x: 24, y: 32, s: 8, dur: 8 },
  { i: 3, x: 31, y: 78, s: 11, dur: 12 },
  { i: 4, x: 39, y: 12, s: 9, dur: 10 },
  { i: 5, x: 47, y: 56, s: 13, dur: 13 },
  { i: 6, x: 55, y: 24, s: 10, dur: 9 },
  { i: 7, x: 62, y: 72, s: 8, dur: 11 },
  { i: 8, x: 69, y: 38, s: 15, dur: 12 },
  { i: 9, x: 77, y: 16, s: 9, dur: 8 },
  { i: 10, x: 84, y: 62, s: 12, dur: 10 },
  { i: 11, x: 90, y: 30, s: 8, dur: 13 },
  { i: 12, x: 93, y: 80, s: 10, dur: 9 },
  { i: 13, x: 5, y: 44, s: 7, dur: 10 },
]

export function Hero() {
  const { t } = useI18n()
  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="aurora" aria-hidden="true">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
        <span className="blob b4" />
        <span className="blob b5" />
        {JOY_BITS.map((bit) => (
          <span key={bit.i} className="joy-bit" style={{ '--i': bit.i, '--x': bit.x, '--y': bit.y, '--s': bit.s, '--dur': bit.dur }} />
        ))}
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
      <Ticker />
    </section>
  )
}

/**
 * A decorative strip of what the page covers, taken from the same data as the sections.
 * Hidden from assistive tech and from print: it repeats information that is already there,
 * and its only job is to slow the eye down between the hero and the first section.
 */
function Ticker() {
  const { t } = useI18n()
  const items = [...SKILL_GROUPS.map((group) => t(group.label)), ...PROJECTS.map((project) => project.title)]
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {[0, 1].map((copy) => (
          <ul className="ticker-row" key={copy}>
            {items.map((item) => (
              <li key={`${copy}-${item}`}>{item}</li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}
