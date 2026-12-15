import { useSyncExternalStore } from 'react'
import { useI18n } from '../i18n.jsx'
import { motion, setMotionOff } from '../motion.js'

export function MotionToggle() {
  const { t } = useI18n()
  useSyncExternalStore((cb) => motion.subscribe(cb), () => motion.snapshot())
  return (
    <button type="button" className="lang-btn motion-toggle" aria-pressed={motion.userOff} onClick={() => setMotionOff(!motion.userOff)}>
      {t('motion.reduce')}
    </button>
  )
}
