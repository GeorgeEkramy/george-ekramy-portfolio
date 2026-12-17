import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n.jsx'
import { useCalm } from '../../hooks/useMotion.js'

/** Counts up to `to` once it scrolls into view (instant in calm mode, including live toggles). */
export function Counter({ to, label }) {
  const { lang } = useI18n()
  const calm = useCalm()
  const ref = useRef(null)
  const [n, setN] = useState(calm ? to : 0)
  const settled = useRef(calm)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    if (calm || !('IntersectionObserver' in window)) {
      settled.current = true
      setN(to)
      return undefined
    }
    if (settled.current) return undefined
    let raf = 0
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return
      io.disconnect()
      settled.current = true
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
  }, [to, calm])
  return (
    <li className="counter" ref={ref}>
      <b>{n.toLocaleString(lang)}</b>
      <span>{label}</span>
    </li>
  )
}
