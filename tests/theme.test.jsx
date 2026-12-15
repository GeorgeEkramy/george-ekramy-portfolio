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
})
