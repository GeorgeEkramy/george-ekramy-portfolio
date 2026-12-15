import { ArrowDown, Download } from 'lucide-react'
import { useI18n } from '../i18n.jsx'
import { CERTIFICATIONS, PROFILE, PROJECTS, SPOKEN } from '../data.js'
import { Counter } from './ui/Counter.jsx'
import { Words } from './ui/Words.jsx'

export function Hero() {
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
