import { useI18n } from '../../i18n.jsx'

export function SkipLabel() {
  const { t } = useI18n()
  return t('nav.skip')
}
