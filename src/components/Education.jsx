import { useI18n } from '../i18n.jsx'
import { EDUCATION } from '../data.js'
import { range } from '../lib/format.js'
import { Chips } from './ui/Chips.jsx'
import { SectionHead } from './ui/SectionHead.jsx'

export function Education() {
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
