import { ArrowUpRight, Award } from 'lucide-react'
import { formatMonth, languageName, useI18n } from '../i18n.jsx'
import { CERTIFICATIONS, EXTRAS, PROFILE, SPOKEN } from '../data.js'
import { range } from '../lib/format.js'
import { SectionHead } from './ui/SectionHead.jsx'

export function Credentials() {
  const { t, lang } = useI18n()
  return (
    <section id="credentials" className="section" aria-labelledby="credentials-title">
      <div className="container">
        <SectionHead id="credentials" index={6} kicker={t('nav.credentials')} title={t('cred.title')} lede={t('cred.lede')} />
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
