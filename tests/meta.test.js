import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { preloadFontTags, preloadFonts } from '../scripts/preload-fonts.mjs'

const root = process.cwd()
const read = (p) => readFileSync(join(root, p), 'utf8')
const site = JSON.parse(read('site.config.json'))
const html = read('index.html')
const sitemap = read('public/sitemap.xml')
const robots = read('public/robots.txt')

const meta = (attr, key) => {
  const tag = [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`${attr}="${key}"`))
  return tag?.match(/content="([^"]*)"/)?.[1]
}
const link = (rel) => html.match(new RegExp(`<link rel="${rel}" href="([^"]*)"`))?.[1]

describe('site.config.json', () => {
  it('is an https origin with no path, query or trailing slash', () => {
    expect(() => new URL(site.url)).not.toThrow()
    const url = new URL(site.url)
    expect(url.protocol).toBe('https:')
    expect(url.pathname).toBe('/')
    expect(url.search).toBe('')
    expect(url.hash).toBe('')
    expect(site.url.endsWith('/')).toBe(false)
    expect(site.name).toBeTruthy()
    expect(site.title).toBeTruthy()
  })
})

describe('index.html metadata', () => {
  it('points canonical, og:url and both images at the configured origin', () => {
    expect(link('canonical')).toBe(`${site.url}/`)
    expect(meta('property', 'og:url')).toBe(`${site.url}/`)
    expect(meta('property', 'og:image')).toBe(`${site.url}/og-image.png`)
    expect(meta('name', 'twitter:image')).toBe(`${site.url}/og-image.png`)
  })

  it('uses the large share card, with dimensions that match the real file', () => {
    expect(meta('name', 'twitter:card')).toBe('summary_large_image')
    const png = readFileSync(join(root, 'public/og-image.png'))
    const width = png.readUInt32BE(16)
    const height = png.readUInt32BE(20)
    expect(width).toBe(1200)
    expect(height).toBe(630)
    expect(meta('property', 'og:image:width')).toBe(String(width))
    expect(meta('property', 'og:image:height')).toBe(String(height))
    expect(meta('property', 'og:image:type')).toBe('image/png')
    expect(meta('property', 'og:image:alt')).toBeTruthy()
    expect(meta('name', 'twitter:image:alt')).toBeTruthy()
  })

  it('keeps the title and description identical to the config', () => {
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]
    // The page writes entities in the title and the config uses the same character.
    expect(title.replace(/&amp;/g, '&').replace(/&#39;/g, "'")).toBe(site.title)
    expect(meta('name', 'description').replace(/&amp;/g, '&')).toBe(site.description)
  })

  it('has exactly one canonical link and no placeholder domain', () => {
    expect((html.match(/rel="canonical"/g) || []).length).toBe(1)
    expect(html).not.toMatch(/your-domain|example\.com|localhost/i)
  })
})

describe('font preload plugin', () => {
  it('preloads the two Latin UI fonts in a stable order whatever the bundle key order is', () => {
    const bundle = {
      'assets/jetbrains-mono-latin-wght-normal-B9CIFXIH.woff2': { type: 'asset' },
      'assets/inter-cyrillic-wght-normal-other.woff2': { type: 'asset' },
      'assets/inter-latin-wght-normal-B-_oQOMI.woff2': { type: 'asset' },
      'assets/index-abc123.js': { type: 'chunk' },
    }
    const reversed = Object.fromEntries(Object.entries(bundle).reverse())
    const expected = [
      '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/inter-latin-wght-normal-B-_oQOMI.woff2">',
      '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/jetbrains-mono-latin-wght-normal-B9CIFXIH.woff2">',
    ]
    expect(preloadFontTags(bundle)).toEqual(expected)
    expect(preloadFontTags(reversed)).toEqual(expected)

    const plugin = preloadFonts()
    const html = '<!doctype html><html><head></head><body></body></html>'
    const first = plugin.transformIndexHtml.handler(html, { bundle })
    const second = plugin.transformIndexHtml.handler(html, { bundle: reversed })
    expect(second).toBe(first)
    expect(first).toContain(expected.join('\n    '))
    expect(first).not.toContain('cyrillic')
    expect(first).not.toContain('index-abc123')
    expect(plugin.transformIndexHtml.handler(html, {})).toBe(html)
  })
})

describe('crawl files', () => {
  it('declares one absolute URL in the sitemap', () => {
    const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])
    expect(locs).toEqual([`${site.url}/`])
    expect(sitemap.trimStart().startsWith('<?xml')).toBe(true)
    expect(sitemap).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')
  })

  it('points robots.txt at that sitemap and allows crawling', () => {
    expect(robots).toMatch(/^User-agent: \*$/m)
    expect(robots).toMatch(/^Allow: \/$/m)
    expect(robots).toMatch(new RegExp(`^Sitemap: ${site.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/sitemap\\.xml$`, 'm'))
    expect(robots).not.toMatch(/Disallow: \/\s*$/m)
  })
})

describe('site:url script', () => {
  it('is idempotent for the current domain', () => {
    const before = ['site.config.json', 'index.html', 'public/sitemap.xml', 'public/robots.txt'].map(read)
    execFileSync(process.execPath, [join(root, 'scripts/set-url.mjs'), site.url], { cwd: root, stdio: 'pipe' })
    const after = ['site.config.json', 'index.html', 'public/sitemap.xml', 'public/robots.txt'].map(read)
    expect(after).toEqual(before)
  })

  it('refuses an origin with a path, a non-https scheme or no argument', () => {
    const run = (...args) => {
      try {
        execFileSync(process.execPath, [join(root, 'scripts/set-url.mjs'), ...args], { cwd: root, stdio: 'pipe' })
        return 0
      } catch (error) {
        return error.status ?? 1
      }
    }
    expect(run()).not.toBe(0)
    expect(run('https://example.com/cv')).not.toBe(0)
    expect(run('http://example.com')).not.toBe(0)
  })
})
