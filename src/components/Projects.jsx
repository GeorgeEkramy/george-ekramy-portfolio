import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { GithubIcon } from './ui/BrandIcons.jsx'
import { useI18n } from '../i18n.jsx'
import { PROJECTS } from '../data.js'
import { useReveal, useSpotlight } from '../hooks/useMotion.js'
import { range } from '../lib/format.js'
import { Chips } from './ui/Chips.jsx'
import { ProjectArt } from './ui/ProjectArt.jsx'
import { SectionHead } from './ui/SectionHead.jsx'

export function Projects() {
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
                {p.start || p.featured ? (
                  <div className="card-meta">
                    {p.start ? <span className="mono">{range(p.start, p.end, lang, t)}</span> : null}
                    {p.featured ? <span className="pill pill-sm">{t('proj.featured')}</span> : null}
                  </div>
                ) : null}
                <h3 className="card-title" lang="en">{p.title}</h3>
                {p.context || p.contextKey || p.team || p.course ? (
                  <p className="card-org" dir="auto">
                    {p.contextKey ? t(p.contextKey) : p.context}
                    {p.team ? ` · ${t('proj.ctxCapstone', { n: p.team.toLocaleString(lang) })}` : null}
                    {p.course ? ` · ${t('proj.ctxCourse', { course: p.course })}` : null}
                  </p>
                ) : null}
                <p className="card-text">{t(`proj.${p.id}.blurb`)}</p>
                <ul className="bullets">
                  {Array.from({ length: p.bullets }, (_, n) => (
                    <li key={n}>{t(`proj.${p.id}.b${n + 1}`)}</li>
                  ))}
                </ul>
                <Chips items={p.stack} />
                {p.demo || p.repo ? (
                  <div className="project-links">
                    {p.demo ? (
                      <a className="link-arrow" href={p.demo} target="_blank" rel="noopener noreferrer">
                        {t('proj.open')}
                        <span className="mono muted link-url" dir="ltr">
                          {p.demoLabel}
                        </span>
                        <ArrowUpRight size={18} className="flip" aria-hidden="true" />
                      </a>
                    ) : null}
                    {p.repo ? (
                      <a className="link-arrow" href={p.repo} target="_blank" rel="noopener noreferrer">
                        <GithubIcon size={17} aria-hidden="true" />
                        {t('proj.repo')}
                        <span className="mono muted link-url" dir="ltr">
                          {p.repoLabel}
                        </span>
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
