import fs from 'node:fs'
import path from 'node:path'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { useTheme, THEME_ORDER } from '../src/hooks/useTheme.js'

function T() { const [theme, toggle] = useTheme(); return <button onClick={toggle}>{theme}</button> }
beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-theme') })

describe('theme', () => {
  it('cycles light, dark, oled and persists', () => {
    localStorage.setItem('ge-theme', 'light'); render(<T />)
    const b = screen.getByRole('button'); expect(b.textContent).toBe('light')
    fireEvent.click(b); expect(b.textContent).toBe('dark'); expect(document.documentElement.dataset.theme).toBe('dark')
    fireEvent.click(b); expect(b.textContent).toBe('oled'); expect(localStorage.getItem('ge-theme')).toBe('oled')
    fireEvent.click(b); expect(b.textContent).toBe('light')
    expect(THEME_ORDER).toEqual(['light', 'dark', 'oled'])
  })
  it('ignores tampered stored values and falls back to the sunlit light default', () => {
    localStorage.setItem('ge-theme', '"><img src=x>'); render(<T />)
    expect(screen.getByRole('button').textContent).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
  it('follows cross-tab sync, rejects junk', () => {
    render(<T />)
    act(() => { window.dispatchEvent(new CustomEvent('ge:sync', { detail: { t: 'theme', v: 'oled' } })) })
    expect(screen.getByRole('button').textContent).toBe('oled')
    act(() => { window.dispatchEvent(new CustomEvent('ge:sync', { detail: { t: 'theme', v: 'evil' } })) })
    expect(screen.getByRole('button').textContent).toBe('oled')
  })
  it('keeps the pre-paint theme-color script, meta tag and React hook on the same palette', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8')
    const hook = fs.readFileSync(path.resolve(__dirname, '../src/hooks/useTheme.js'), 'utf8')
    for (const hex of ['#1B120B', '#FFF7E8', '#000000']) {
      expect(html).toContain(hex)
      expect(hook).toContain(hex)
    }
    expect(html).toMatch(/<html lang="en" data-theme="light">/)
    expect(html).toMatch(/<meta name="theme-color" content="#FFF7E8" \/>/)
    expect(html).toMatch(/theme === 'light' \? '#FFF7E8' : theme === 'oled' \? '#000000' : '#1B120B'/)
    expect(html).toMatch(/stored : 'light'/)
    expect(html).not.toContain('prefers-color-scheme: light')
    const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/site.webmanifest'), 'utf8'))
    expect(manifest.background_color).toBe('#FFF7E8')
    expect(manifest.theme_color).toBe('#FFF7E8')
  })
})
