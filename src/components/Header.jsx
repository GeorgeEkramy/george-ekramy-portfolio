import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { useI18n } from '../i18n.jsx'
import { PROFILE, SECTIONS } from '../data.js'
import { ThemeGlyph } from './ui/ThemeGlyph.jsx'

export function Header({ theme, onTheme, active }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const toggleRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const menu = menuRef.current
    menu?.querySelector('a[href]')?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (e.key !== 'Tab') return
      const items = [toggleRef.current, ...(menu ? Array.from(menu.querySelectorAll('a[href], button:not([disabled])')) : [])].filter(Boolean)
      if (!items.length) return
      const i = items.indexOf(document.activeElement)
      if (e.shiftKey && i <= 0) {
        e.preventDefault()
        items[items.length - 1].focus()
      } else if (!e.shiftKey && (i === -1 || i === items.length - 1)) {
        e.preventDefault()
        items[0].focus()
      }
    }

    const onResize = () => {
      if (window.innerWidth >= 1040) setOpen(false)
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  const themeLabel = theme === 'light' ? t('ui.theme.dark') : theme === 'dark' ? t('ui.theme.oled') : t('ui.theme.light')

  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="#home" onClick={() => setOpen(false)}>
          <span className="brand-mark" aria-hidden="true">
            GE
          </span>
          <span className="brand-name">{PROFILE.name}</span>
        </a>
        <nav className="nav" aria-label={t('nav.main')}>
          {SECTIONS.map((id) => (
            <a key={id} href={`#${id}`} className="nav-link" aria-current={active === id ? 'location' : undefined}>
              {t(`nav.${id}`)}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <a className="header-cv" href={PROFILE.cv} download="George_Ekramy_CV.pdf">
            <Download size={16} aria-hidden="true" />
            {t('hero.ctaCv')}
          </a>
          <button type="button" className="icon-btn" onClick={onTheme} aria-label={themeLabel} title={themeLabel}>
            <ThemeGlyph theme={theme} />
          </button>
          <button
            type="button"
            ref={toggleRef}
            className={`icon-btn menu-btn${open ? ' is-open' : ''}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? t('nav.close') : t('nav.menu')}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="burger" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>
      <div
        id="mobile-menu"
        ref={menuRef}
        className={`mobile-menu${open ? ' is-open' : ''}`}
        hidden={!open}
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.main')}
      >
        <nav aria-label={t('nav.main')}>
          <a className="mm-cv" href={PROFILE.cv} download="George_Ekramy_CV.pdf" onClick={() => setOpen(false)} style={{ '--i': 0 }}>
            <Download size={20} aria-hidden="true" />
            {t('hero.ctaCv')}
          </a>
          {SECTIONS.map((id, i) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)} aria-current={active === id ? 'location' : undefined} style={{ '--i': i + 1 }}>
              <span className="mm-idx">{String(i + 1).padStart(2, '0')}</span>
              {t(`nav.${id}`)}
            </a>
          ))}
        </nav>
      </div>
    </header>
  )
}
