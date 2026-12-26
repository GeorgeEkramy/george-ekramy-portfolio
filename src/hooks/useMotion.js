import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { motion } from '../motion.js'

const calmSnapshot = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  return (
    motion.tier === 0 ||
    motion.userOff ||
    document.documentElement.dataset.fx === '0' ||
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}
const subscribeMotion = (cb) => motion.subscribe(cb)

/**
 * True in calm mode: the OS reduced-motion preference, a stored `ge-motion=off`
 * choice or the footer "Reduce motion" control. Components subscribe to the shared
 * motion store so toggling it stops or settles animation immediately.
 */
export function useCalm() {
  return useSyncExternalStore(subscribeMotion, calmSnapshot, () => false)
}

/** Pauses ambient decoration while it is out of view: calmer reading, less battery. */
function useAmbientPause() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined
    const els = Array.from(document.querySelectorAll('.aurora, .art'))
    if (!els.length) return undefined
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.toggleAttribute('data-paused', !e.isIntersecting)),
      { rootMargin: '140px 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
}

/** Adds .is-visible to [data-reveal] elements as they scroll into view. */
function useReveal(deps) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('[data-reveal]:not(.is-visible)'))
    if (!els.length) return undefined
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'))
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible')
            io.unobserve(e.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [deps])
}

function useScrollProgress() {
  const ref = useRef(null)
  useEffect(() => {
    let raf = 0
    const hero = document.querySelector('.hero')
    const update = () => {
      raf = 0
      if (hero) hero.style.setProperty('--sy', String(Math.min(window.scrollY, 1400)))
      const el = ref.current
      if (!el) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      el.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    // Content height changes without scrolling (language switch, lab results, fonts), so the
    // maximum must be measured again instead of waiting for the next scroll event.
    let observer
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(onScroll)
      if (document.body) observer.observe(document.body)
    }
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])
  return ref
}

/** Cursor spotlight + gentle tilt for fine-pointer devices only. */
function useSpotlight() {
  const onMove = useCallback((e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    el.style.setProperty('--mx', `${x}px`)
    el.style.setProperty('--my', `${y}px`)
    if (el.dataset.tilt) {
      el.style.setProperty('--rx', `${((y / r.height) * 2 - 1) * -3}deg`)
      el.style.setProperty('--ry', `${((x / r.width) * 2 - 1) * 3}deg`)
    }
  }, [])
  const onLeave = useCallback((e) => {
    e.currentTarget.style.setProperty('--rx', '0deg')
    e.currentTarget.style.setProperty('--ry', '0deg')
  }, [])
  const onDown = useCallback((e) => {
    if (e.pointerType === 'mouse') return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
    el.classList.add('is-touch')
    window.setTimeout(() => el.classList.remove('is-touch'), 650)
  }, [])
  return { onPointerMove: onMove, onPointerLeave: onLeave, onPointerDown: onDown }
}

export { useAmbientPause, useReveal, useScrollProgress, useSpotlight }
