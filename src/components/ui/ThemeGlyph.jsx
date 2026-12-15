import { Contrast, Moon, Sun } from 'lucide-react'

/** Three theme glyphs share one box; the next one rolls in as the current one rolls out. */
export function ThemeGlyph({ theme }) {
  const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'oled' : 'light'
  return (
    <span className="theme-glyph" aria-hidden="true">
      <Moon size={18} data-on={next === 'dark' ? '1' : '0'} />
      <Contrast size={18} data-on={next === 'oled' ? '1' : '0'} />
      <Sun size={18} data-on={next === 'light' ? '1' : '0'} />
    </span>
  )
}
