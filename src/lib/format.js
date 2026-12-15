import { formatMonth } from '../i18n.jsx'

export function range(start, end, lang, t) {
  const a = formatMonth(start, lang)
  if (!end) return `${a} — ${t('ui.present')}`
  if (end === start) return a
  return `${a} — ${formatMonth(end, lang)}`
}
