import { useI18n } from '../i18n.jsx'
import { EXPERIENCE } from '../data.js'
import { useSpotlight } from '../hooks/useMotion.js'
import { range } from '../lib/format.js'
import { Chips } from './ui/Chips.jsx'
import { SectionHead } from './ui/SectionHead.jsx'

export function Experience() {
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
