import { LANGUAGES, useI18n } from '../i18n.jsx'
import { MotionToggle } from './MotionToggle.jsx'

export function Footer() {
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
