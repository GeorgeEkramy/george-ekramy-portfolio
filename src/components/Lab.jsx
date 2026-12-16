import { useI18n } from '../i18n.jsx'
import { SectionHead } from './ui/SectionHead.jsx'
import { FitCheck } from '../lab/FitCheck.jsx'
import { ClassifierSandbox } from '../lab/ClassifierSandbox.jsx'
import { CartPole } from '../lab/CartPole.jsx'
import { NeuralPlayground } from '../lab/NeuralPlayground.jsx'
import { DriftWatch } from '../lab/DriftWatch.jsx'

/**
 * The Lab: small, inspectable tools that run in this tab. Each tool is independent and owns its
 * own state, so one can be replaced without touching the others.
 */
export function Lab() {
  const { t } = useI18n()
  return (
    <section id="lab" className="section" aria-labelledby="lab-title">
      <div className="container">
        <SectionHead id="lab" index={4} kicker={t('nav.lab')} title={t('lab.title')} lede={t('lab.lede')} />
        <div className="lab-stack">
          <FitCheck />
          <ClassifierSandbox />
          <div className="lab-grid">
            <NeuralPlayground />
            <DriftWatch />
          </div>
          <CartPole />
        </div>
      </div>
    </section>
  )
}
