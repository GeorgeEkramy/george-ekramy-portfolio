import { lazy, Suspense, useEffect } from 'react'
import { useI18n } from './i18n.jsx'
import { SECTIONS } from './data.js'
import { initMotion } from './motion.js'
import { useTheme } from './hooks/useTheme.js'
import { useActiveSection } from './hooks/useActiveSection.js'
import { useAmbientPause, useReveal, useScrollProgress } from './hooks/useMotion.js'
import { Header } from './components/Header.jsx'
import { Hero } from './components/Hero.jsx'
import { Experience } from './components/Experience.jsx'
import { Education } from './components/Education.jsx'
import { Projects } from './components/Projects.jsx'
import { Lab } from './components/Lab.jsx'
import { Skills } from './components/Skills.jsx'
import { Credentials } from './components/Credentials.jsx'
import { Contact } from './components/Contact.jsx'
import { Footer } from './components/Footer.jsx'
import { ToTop } from './components/ToTop.jsx'
import { SkipLabel } from './components/ui/SkipLabel.jsx'

// The assistant (NLP + topic model) is split out so it never delays first paint.
const ChatPanel = lazy(() => import('./assistant/ChatPanel.jsx'))

/**
 * App shell. Section order, the rail, the progress line and the assistant mount
 * live here; each section owns its own markup and data binding.
 */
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
      <div className="cursor-aura" aria-hidden="true" />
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
        <Lab />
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
