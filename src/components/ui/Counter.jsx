import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n.jsx'

/** Counts up to `to` once it scrolls into view (instant when motion is reduced). */
export function Counter({ to, label }) {
  const { lang } = useI18n()
  const ref = useRef(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    const el = ref.current
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!el || reduce || !('IntersectionObserver' in window)) {
      setN(to)
      return undefined
    }
    let raf = 0
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (now) => {
        // rAF's timestamp can predate the effect's t0 by a fraction of a frame; without
        // the lower clamp the eased value goes slightly negative and formats as "-0".
        const k = Math.min(1, Math.max(0, (now - t0) / 800))
        setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [to])
  return (
    <li className="counter" ref={ref}>
      <b>{n.toLocaleString(lang)}</b>
      <span>{label}</span>
    </li>
  )
}
