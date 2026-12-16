import { useI18n } from '../i18n.jsx'
import { SKILL_GROUPS } from '../data.js'
import { Chips } from './ui/Chips.jsx'
import { SectionHead } from './ui/SectionHead.jsx'

export function Skills() {
  const { t } = useI18n()
  return (
    <section id="skills" className="section" aria-labelledby="skills-title">
      <div className="container">
        <SectionHead id="skills" index={5} kicker={t('nav.skills')} title={t('skills.title')} lede={t('skills.lede')} />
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
