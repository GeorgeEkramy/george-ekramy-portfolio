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
  it('ignores tampered stored values and falls back to dark/light by preference', () => {
    localStorage.setItem('ge-theme', '"><img src=x>'); render(<T />)
    expect(['light', 'dark']).toContain(screen.getByRole('button').textContent)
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
    for (const hex of ['#120A2E', '#FBF6FF', '#000000']) {
      expect(html).toContain(hex)
      expect(hook).toContain(hex)
    }
    expect(html).toMatch(/<meta name="theme-color" content="#120A2E" \/>/)
    expect(html).toMatch(/theme === 'light' \? '#FBF6FF' : theme === 'oled' \? '#000000' : '#120A2E'/)
    const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/site.webmanifest'), 'utf8'))
    expect(manifest.background_color).toBe('#120A2E')
    expect(manifest.theme_color).toBe('#120A2E')
  })
})
