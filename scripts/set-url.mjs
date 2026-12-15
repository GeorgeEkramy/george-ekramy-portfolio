#!/usr/bin/env node
/**
 * Rewrite every absolute URL the site publishes.
 *
 * The public domain appears in four files: site.config.json, index.html (canonical, og:url,
 * og:image, twitter:image), public/sitemap.xml and public/robots.txt. They are hand-written
 * files, so there is no template step where one change fans out. This script is that step,
 * and tests/meta.test.js fails the build when the four drift apart.
 *
 *   npm run site:url -- https://george-ekramy.com
 *
 * Every pattern must match; a renamed tag stops the script instead of silently leaving an
 * old domain in the page.
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const raw = (process.argv[2] || '').trim()
if (!raw) {
  console.error('usage: npm run site:url -- https://example.com')
  process.exit(1)
}

let parsed
try {
  parsed = new URL(raw)
} catch {
  console.error(`not a URL: ${raw}`)
  process.exit(1)
}
if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
  console.error('the public site must be https (http is only accepted for localhost)')
  process.exit(1)
}
if (parsed.search || parsed.hash || (parsed.pathname !== '/' && parsed.pathname !== '')) {
  console.error('pass the origin only, for example https://example.com')
  process.exit(1)
}

const base = `${parsed.protocol}//${parsed.host}`
const configPath = join(root, 'site.config.json')
const config = JSON.parse(readFileSync(configPath, 'utf8'))

const edits = [
  [
    join(root, 'site.config.json'),
    (text) => {
      const next = JSON.stringify({ ...config, url: base }, null, 2) + '\n'
      // JSON.stringify always writes \n; keep the file's own line endings so a rewrite on
      // Windows does not show up as a whole-file diff.
      return text.includes('\r\n') ? next.replace(/\n/g, '\r\n') : next
    },
  ],
  [
    join(root, 'index.html'),
    (text) =>
      replaceAll(text, [
        [/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${base}/"`],
        [/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${base}/"`],
        [/<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="${base}/og-image.png"`],
        [/<meta name="twitter:image" content="[^"]*"/, `<meta name="twitter:image" content="${base}/og-image.png"`],
      ]),
  ],
  [
    join(root, 'public', 'sitemap.xml'),
    (text) => replaceAll(text, [[/<loc>[^<]*<\/loc>/, `<loc>${base}/</loc>`]]),
  ],
  [
    join(root, 'public', 'robots.txt'),
    (text) => replaceAll(text, [[/^Sitemap: .*$/m, `Sitemap: ${base}/sitemap.xml`]]),
  ],
]

for (const [file, transform] of edits) {
  const before = readFileSync(file, 'utf8')
  const after = transform(before)
  if (!after.includes(base)) throw new Error(`${file} did not end up containing ${base}`)
  // Already correct: write nothing, so running the script twice is a no-op rather than a
  // rewrite that changes timestamps (or, on a checkout with different line endings, bytes).
  if (after === before) continue
  // Write through a sibling temp file and rename: a reader in another process must never
  // observe a half-written index.html. The test suite reads these files while running.
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, after)
  renameSync(tmp, file)
}

console.log(`site url set to ${base}`)
console.log('files: site.config.json, index.html, public/sitemap.xml, public/robots.txt')

function replaceAll(text, pairs) {
  let out = text
  for (const [pattern, replacement] of pairs) {
    if (!pattern.test(out)) throw new Error(`pattern not found: ${pattern}`)
    out = out.replace(pattern, replacement)
  }
  return out
}
