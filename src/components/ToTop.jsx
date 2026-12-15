import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { useI18n } from '../i18n.jsx'

export function ToTop() {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  const [atFoot, setAtFoot] = useState(false)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setShow(window.scrollY > 1200)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })

    // The footer bar ends with its own "Back to top" link; hiding the floating one there
    // avoids stacking two targets on top of each other on a phone.
    let io
    const bar = document.querySelector('.footer-bar')
    if (bar && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(([entry]) => setAtFoot(entry.isIntersecting), { threshold: 0.6 })
      io.observe(bar)
    }

    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
      io?.disconnect()
    }
  }, [])
  const visible = show && !atFoot
  return (
    <a
      href="#home"
      className={`to-top-fab${visible ? ' is-on' : ''}`}
      aria-label={t('footer.top')}
      aria-hidden={visible ? undefined : 'true'}
      tabIndex={visible ? 0 : -1}
    >
      <ArrowUp size={20} aria-hidden="true" />
    </a>
  )
}
