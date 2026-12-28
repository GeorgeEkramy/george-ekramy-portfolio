import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCE,
  EXTRAS,
  PROFILE,
  PROJECTS,
  SECTIONS,
  SKILL_GROUPS,
  SPOKEN,
} from '../src/data.js'
import { range } from '../src/lib/format.js'
import { buildServiceWorker, serviceWorkerSource } from '../scripts/build-sw.mjs'
import en from '../src/locales/en.json'

const has = (key) => typeof en[key] === 'string' && en[key].trim().length > 0
const root = (file) => path.resolve(__dirname, '..', file)

describe('CV content coverage', () => {
  it('education entries carry the keys the section renders', () => {
    expect(EDUCATION.length).toBeGreaterThanOrEqual(2)
    for (const e of EDUCATION) {
      expect(has(e.degreeKey), `${e.id}: ${e.degreeKey}`).toBe(true)
      expect(has(e.place), `${e.id}: ${e.place}`).toBe(true)
      if (e.noteKey) expect(has(e.noteKey), `${e.id}: ${e.noteKey}`).toBe(true)
      if (e.coursework) expect(e.coursework.length).toBeGreaterThan(0)
    }
    expect(EDUCATION.some((e) => e.coursework && e.coursework.length >= 4)).toBe(true)
  })

  it('every data-driven sentence resolves in English', () => {
    for (const job of EXPERIENCE) {
      for (const k of ['role', 'summary']) expect(has(`exp.${job.id}.${k}`), k).toBe(true)
      for (let n = 1; n <= job.bullets; n++) expect(has(`exp.${job.id}.b${n}`), `b${n}`).toBe(true)
    }
    for (const p of PROJECTS) {
      expect(has(`proj.${p.id}.blurb`), p.id).toBe(true)
      for (let n = 1; n <= p.bullets; n++) expect(has(`proj.${p.id}.b${n}`), `b${n}`).toBe(true)
    }
    for (const g of SKILL_GROUPS) {
      expect(has(g.label), g.label).toBe(true)
      for (const item of g.items) if (item.k) expect(has(item.k), item.k).toBe(true)
    }
    for (const x of EXTRAS) {
      for (const k of ['role', 'note']) expect(has(`extras.${x.id}.${k}`), k).toBe(true)
    }
  })

  it('sections match the navigation labels, in page order', () => {
    expect(SECTIONS).toEqual(['experience', 'education', 'projects', 'lab', 'skills', 'credentials', 'contact'])
    for (const id of SECTIONS) expect(has(`nav.${id}`), `nav.${id}`).toBe(true)
  })

  it('shows a CV-sized body of work', () => {
    expect(PROJECTS.length).toBe(12)
    expect(CERTIFICATIONS.length).toBe(7)
    expect(SPOKEN.map((s) => s.code)).toEqual(['ar', 'en', 'de'])
  })

  it('gives every project one of the filter categories, each with a label', () => {
    for (const p of PROJECTS) expect(['web', 'hardware', 'science', 'ai'], p.id).toContain(p.kind)
    expect(has('proj.filterAll')).toBe(true)
    for (const kind of new Set(PROJECTS.map((p) => p.kind))) {
      const key = `proj.filter${kind.charAt(0).toUpperCase()}${kind.slice(1)}`
      expect(has(key), key).toBe(true)
    }
  })

  it('publishes every new public GitHub repository with a repo link and no date', () => {
    const expected = {
      cancer: 'cancer-detection-platform',
      paperwork: 'medical-paperwork-assistant',
      wardwatch: 'hospital-early-warning',
      hemoscope: 'blood-test-screening',
      foresight: 'predictive-maintenance-rul',
      sentinel: 'credit-card-fraud-detection',
      sara7a: 'Sara7a',
    }
    for (const [id, slug] of Object.entries(expected)) {
      const project = PROJECTS.find((p) => p.id === id)
      expect(project, id).toBeTruthy()
      expect(project.repo, id).toBe(`https://github.com/GeorgeEkramy/${slug}`)
      expect(project.repoLabel, id).toBe(`GeorgeEkramy/${slug}`)
      expect(project.start, id).toBeUndefined()
      expect(project.end, id).toBeUndefined()
      expect(project.contextKey, id).toBe('proj.ctxIndependent')
      expect(project.bullets, id).toBeGreaterThanOrEqual(3)
    }
    for (const project of PROJECTS) {
      if (project.repo) {
        expect(project.repo).toMatch(/^https:\/\/github\.com\/GeorgeEkramy\/[A-Za-z0-9._-]+$/)
        expect(project.repoLabel).toMatch(/^GeorgeEkramy\//)
      }
      if (project.demo) expect(project.demo).toMatch(/^https:\/\//)
    }
    expect(has('proj.ctxIndependent')).toBe(true)
    expect(has('proj.repo')).toBe(true)
  })

  it('renders an ongoing role as "start — Present", never a bare month', () => {
    const t = (k) => ({ 'ui.present': 'Present' })[k] ?? k
    expect(range('2026-07', null, 'en', t)).toBe('Jul 2026 — Present')
    expect(range('2026-04', '2026-05', 'en', t)).toBe('Apr 2026 — May 2026')
    expect(range('2026-07', '2026-07', 'en', t)).toBe('Jul 2026')
    expect(EXPERIENCE.some((job) => !job.end)).toBe(true)
  })

  it('ships a vCard that matches the contact details on the page', () => {
    const vcf = fs.readFileSync(root('public/george-ekramy.vcf'), 'utf8')
    expect(vcf.startsWith('BEGIN:VCARD')).toBe(true)
    expect(vcf.trimEnd().endsWith('END:VCARD')).toBe(true)
    expect(vcf).toContain(`FN:${PROFILE.name}`)
    expect(vcf).toContain(PROFILE.email)
    expect(vcf).toContain(`TEL;TYPE=CELL:${PROFILE.phoneHref}`)
    expect(vcf).toContain(PROFILE.linkedin)
    expect(vcf).toContain(`URL:${PROFILE.github}`)
  })

  it('ships a web manifest and structured data that match the CV', () => {
    const manifest = JSON.parse(fs.readFileSync(root('public/site.webmanifest'), 'utf8'))
    expect(manifest.start_url).toBe('/')
    expect(manifest.icons.some((i) => i.sizes === 'any')).toBe(true)
    const html = fs.readFileSync(root('index.html'), 'utf8')
    expect(html).toContain('rel="manifest"')
    const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
    expect(json.worksFor.name).toContain('ACUD')
    expect(json.sameAs).toContain(PROFILE.github)
    expect(json.knowsLanguage).toEqual(['Arabic', 'English', 'German'])
    expect(json.hasCredential).toHaveLength(CERTIFICATIONS.length)
    expect(json.hasCredential.map((c) => c.name).sort()).toEqual(CERTIFICATIONS.map((c) => c.name).sort())
  })

  it('ships social metadata that stays valid without a domain', () => {
    const html = fs.readFileSync(root('index.html'), 'utf8')
    expect(html).toContain('<meta property="og:type" content="website" />')
    expect(html).toContain('<meta property="og:site_name" content="George Ekramy" />')
    expect(html).toContain('<meta property="og:locale" content="en_GB" />')
    // Absolute URLs moved to site.config.json; tests/meta.test.js asserts canonical,
    // og:url, og:image and the sitemap all agree with it.
    expect(html).toContain('property="og:image"')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(html).toContain('rel="canonical"')
  })

  it('keeps the Netlify _headers and Vercel cache rules in sync', () => {
    const lines = fs.readFileSync(root('public/_headers'), 'utf8').split('\n')
    const netlify = new Map()
    let current = null
    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith('#')) continue
      if (!line.startsWith(' ')) {
        current = line.trim()
        continue
      }
      const [key, ...rest] = line.trim().split(':')
      if (key.trim().toLowerCase() === 'cache-control') netlify.set(current, rest.join(':').trim())
    }
    const cacheRule = (h) => h.headers.find((x) => x.key === 'Cache-Control')?.value
    const vercel = new Map(
      JSON.parse(fs.readFileSync(root('vercel.json'), 'utf8'))
        .headers.filter(cacheRule)
        .map((h) => [h.source, cacheRule(h)]),
    )
    const asVercel = (source) => (source.endsWith('/*') ? `${source.slice(0, -1)}(.*)` : source)
    expect([...netlify.keys()].map(asVercel).sort()).toEqual([...vercel.keys()].sort())
    for (const [source, value] of netlify) expect(vercel.get(asVercel(source)), source).toBe(value)
  })

  it('pins the CSP hash and the security headers to the same values in both header files', () => {
    // Browsers normalise CRLF to LF before hashing the inline script, so hash the same text they do.
    const html = fs.readFileSync(root('index.html'), 'utf8').replace(/\r\n/g, '\n')
    const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    expect(inline, 'exactly one inline script').toHaveLength(1)
    const hash = `sha256-${createHash('sha256').update(inline[0][1]).digest('base64')}`

    const netlify = new Map()
    let source = null
    for (const line of fs.readFileSync(root('public/_headers'), 'utf8').split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith('#')) continue
      if (!line.startsWith(' ')) {
        source = line.trim()
        netlify.set(source, new Map())
        continue
      }
      const split = line.indexOf(':')
      netlify.get(source).set(line.slice(0, split).trim().toLowerCase(), line.slice(split + 1).trim())
    }
    const netlifyAll = netlify.get('/*')
    expect(netlifyAll, 'public/_headers /* block').toBeTruthy()

    const vercelAll = JSON.parse(fs.readFileSync(root('vercel.json'), 'utf8')).headers.find(
      (h) => h.source === '/(.*)',
    )
    expect(vercelAll, 'vercel.json /(.*) block').toBeTruthy()
    const vercel = new Map(vercelAll.headers.map((h) => [h.key.toLowerCase(), h.value]))

    const security = [
      'content-security-policy',
      'x-content-type-options',
      'x-frame-options',
      'referrer-policy',
      'permissions-policy',
      'cross-origin-opener-policy',
      'strict-transport-security',
    ]
    for (const key of security) {
      expect(netlifyAll.get(key), `public/_headers ${key}`).toBeTruthy()
      expect(vercel.get(key), `vercel.json ${key}`).toBeTruthy()
      expect(netlifyAll.get(key), key).toBe(vercel.get(key))
    }
    for (const csp of [netlifyAll.get('content-security-policy'), vercel.get('content-security-policy')]) {
      expect(csp).toContain(`script-src 'self' '${hash}'`)
    }
  })

  it('pins the API Python version to the one CI tests', () => {
    const pinned = fs.readFileSync(root('.python-version'), 'utf8').trim()
    const ci = fs.readFileSync(root('.github/workflows/ci.yml'), 'utf8')
    const match = ci.match(/python-version:\s*['"]?([\d.]+)['"]?/)
    expect(pinned).toMatch(/^3\.\d+$/)
    expect(match).not.toBeNull()
    expect(pinned).toBe(match[1])
  })

  it('keeps the no-JavaScript fallback pointing at every essential link', () => {
    const html = fs.readFileSync(root('index.html'), 'utf8')
    const count = (needle) => html.split(needle).length - 1
    for (const href of [PROFILE.cv, `mailto:${PROFILE.email}`, PROFILE.linkedin, PROFILE.github]) {
      expect(count(`href="${href}"`)).toBe(1)
    }
    const block = html.match(/<noscript>([\s\S]*?)<\/noscript>/)[1]
    expect(block).toContain(PROFILE.phone)
  })

  it('keeps the README file map, language list and document test counts honest', () => {
    const read = (file) => fs.readFileSync(root(file), 'utf8').replace(/\r\n/g, '\n')
    const readme = read('README.md')

    // Every path in the README structure block exists; globs must match files.
    const block = readme.match(/## Structure\n\n```text\n([\s\S]*?)```/)
    expect(block, 'README structure block').not.toBeNull()
    const entries = block[1].split('\n').map((line) => line.trim()).filter(Boolean)
    expect(entries.length).toBeGreaterThan(20)
    for (const line of entries) {
      const token = line.split(/\s{2,}/)[0]
      if (token.includes('*')) {
        const cut = token.lastIndexOf('/')
        const dir = token.slice(0, cut)
        const pattern = token.slice(cut + 1).replace(/[.]/g, '\\.').replace(/\*/g, '.*')
        const matches = fs.readdirSync(root(dir)).filter((f) => new RegExp(`^${pattern}$`).test(f))
        expect(matches.length, token).toBeGreaterThan(0)
      } else {
        expect(fs.existsSync(root(token)), token).toBe(true)
      }
    }

    // The 29 languages named in the prose are exactly the locale files on disk.
    const list = readme.match(/The interface ships in (\d+) languages: `([^`]+)`/)
    expect(list, 'README language list').not.toBeNull()
    const files = fs
      .readdirSync(root('src/locales'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/, ''))
      .sort()
    expect(Number(list[1])).toBe(files.length)
    expect(list[2].split(',').map((code) => code.trim()).sort()).toEqual(files)

    // Every current document agrees on the web test count and the file count.
    const testFiles = fs.readdirSync(root('tests')).filter((f) => /\.test\.jsx?$/.test(f)).length
    expect(testFiles).toBe(14)
    const claims = []
    const grab = (doc, re, fileGroup = null) => {
      // TESTING.md keeps older passes as history; only its "Current build" section counts.
      const text = doc === 'TESTING.md' ? read(doc).split('\n## Unit tests (npm test)')[0] : read(doc)
      const matches = [...text.matchAll(re)]
      expect(matches.length, `${doc}: ${re}`).toBeGreaterThan(0)
      for (const m of matches) {
        claims.push({ doc, tests: Number(m[1]), files: fileGroup ? Number(m[fileGroup]) : null })
      }
    }
    grab('README.md', /tests-(\d+)%20web%20/g)
    grab('README.md', /(\d+) web tests\b/g)
    grab('README.md', /(\d+) tests across (\d+) files/g, 2)
    grab('README.md', /npm test\s+(\d+) tests \/ (\d+) files/g, 2)
    grab('HANDOVER.md', /(\d+) web tests \((\d+) files\)/g, 2)
    grab('HANDOVER.md', /(\d+) tests across (\d+) files/g, 2)
    grab('TESTING.md', /(\d+) tests across (\d+) files/g, 2)
    grab('TESTING.md', /`npm test` (\d+)\/(\d+)/g)
    grab('CONTRIBUTING.md', /npm test\s+# (\d+) web tests/g)
    grab('.github/PULL_REQUEST_TEMPLATE.md', /`npm test` \((\d+) web tests\)/g)
    const total = claims[0].tests
    for (const claim of claims) {
      expect(claim.tests, `${claim.doc} says ${claim.tests} web tests`).toBe(total)
      if (claim.files !== null) expect(claim.files, `${claim.doc} says ${claim.files} files`).toBe(testFiles)
    }
  })

  it('keeps the contact throttle identical in browser, API, locale copy and docs', () => {
    const form = fs.readFileSync(root('src/components/ContactForm.jsx'), 'utf8')
    const api = fs.readFileSync(root('api/index.py'), 'utf8')
    const env = fs.readFileSync(root('.env.example'), 'utf8')
    expect(form).toContain('export const CONTACT_LIMIT = 5')
    expect(form).toContain('export const CONTACT_WINDOW = 10 * 60 * 1000')
    expect(api).toContain('RATE_WINDOW = 600.0')
    expect(api).toContain('os.getenv("CONTACT_RATE_LIMIT", "5")')
    expect(env).toContain('CONTACT_RATE_LIMIT=5')
    expect(env).toContain('Requests per IP per 10 minutes')
    expect(en['form.rate']).toContain('10 minutes')
    const files = fs.readdirSync(root('src/locales')).filter((f) => f.endsWith('.json'))
    expect(files).toHaveLength(29)
    for (const file of files) {
      const rate = JSON.parse(fs.readFileSync(root(`src/locales/${file}`), 'utf8'))['form.rate']
      expect(rate, file).not.toMatch(/15|۱۵|১৫/)
      expect(rate, file).toMatch(/10|۱۰|১০/)
    }
  })

  it('pins text files to LF and binary assets to binary in .gitattributes', () => {
    const raw = fs.readFileSync(root('.gitattributes'))
    expect(raw.includes('\r\n')).toBe(false)
    const lines = raw
      .toString('utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
    expect(lines).toContain('* text=auto eol=lf')
    for (const ext of ['pdf', 'docx', 'png', 'ico', 'jpg', 'jpeg', 'webp', 'gif', 'woff', 'woff2']) {
      expect(lines, `*.${ext}`).toContain(`*.${ext} binary`)
    }
    // The vCard is served verbatim and cached by content hash: CRLF in a Windows checkout used to
    // make it 12 bytes longer than the LF file production serves.
    const vcf = fs.readFileSync(root('public/george-ekramy.vcf'))
    expect(vcf.includes('\r\n')).toBe(false)
    expect(vcf.at(-1)).toBe(0x0a)
  })

  it('pins every GitHub Actions step to a full commit SHA with a version comment', () => {
    const dir = root('.github/workflows')
    const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))
    expect(files.length).toBeGreaterThan(0)
    let uses = 0
    for (const file of files) {
      const lines = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n').split('\n')
      for (const line of lines) {
        const match = line.match(/^\s*-?\s*uses:\s*(\S+)(?:\s+#\s*(.+))?\s*$/)
        if (!match) continue
        uses++
        expect(match[1], `${file}: ${match[1]}`).toMatch(/^[^@\s]+@[0-9a-f]{40}$/)
        expect(match[2], `${file}: ${match[1]} carries a version comment`).toMatch(/^v\d+/)
      }
    }
    expect(uses).toBeGreaterThanOrEqual(4)
  })

  it('generates a service worker that precaches the built shell under a content version', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-build-'))
    try {
      fs.mkdirSync(path.join(tmp, 'assets'))
      fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><title>v1</title>')
      fs.writeFileSync(path.join(tmp, 'assets', 'app-abc123.js'), 'console.log(1)')
      fs.writeFileSync(path.join(tmp, 'assets', 'ar-abc123.js'), 'console.log("ar")')
      fs.writeFileSync(path.join(tmp, 'favicon.svg'), '<svg/>')
      fs.writeFileSync(path.join(tmp, 'George_Ekramy_CV.pdf'), '%PDF-1.4')
      fs.writeFileSync(path.join(tmp, 'george-ekramy.vcf'), 'BEGIN:VCARD')
      expect(fs.existsSync(root('public/George_Ekramy_CV.pdf'))).toBe(true)
      expect(fs.existsSync(root('public/george-ekramy.vcf'))).toBe(true)
      const first = buildServiceWorker(tmp)
      const sw = fs.readFileSync(path.join(tmp, 'sw.js'), 'utf8')
      expect(first.entries).toEqual(
        expect.arrayContaining([
          '/index.html',
          '/favicon.svg',
          '/assets/app-abc123.js',
          '/George_Ekramy_CV.pdf',
          '/george-ekramy.vcf',
        ]),
      )
      // Non-English locale chunks are warmed on demand, not installed with the shell.
      expect(first.entries).not.toContain('/assets/ar-abc123.js')
      expect(first.locales).toEqual({ ar: '/assets/ar-abc123.js' })
      expect(sw).toContain('const LOCALE_ASSETS = {"ar":"/assets/ar-abc123.js"}')
      expect(sw).toContain("data.type !== 'cache-locale'")
      expect(sw).toContain(`portfolio-${first.version}`)
      expect(sw).toContain("url.pathname.startsWith('/api/')")
      expect(sw).toContain("request.mode === 'navigate'")
      expect(sw).not.toContain('skipWaiting')
      const pkg = JSON.parse(fs.readFileSync(root('package.json'), 'utf8'))
      expect(pkg.scripts.build).toContain('scripts/build-sw.mjs')
      // A locale chunk change still invalidates the whole cache, even though it is not in PRECACHE.
      fs.writeFileSync(path.join(tmp, 'assets', 'ar-abc123.js'), 'console.log("ar v2")')
      const localeChanged = buildServiceWorker(tmp)
      expect(localeChanged.version).not.toBe(first.version)
      fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><title>v2</title>')
      const second = buildServiceWorker(tmp)
      expect(second.version).not.toBe(first.version)
      expect(second.version).not.toBe(localeChanged.version)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })

  it('keeps download navigations out of the cached page and serves cached downloads offline', async () => {
    const ORIGIN = 'https://portfolio.test'
    const entries = ['/index.html', '/George_Ekramy_CV.pdf', '/george-ekramy.vcf', '/assets/app.js']
    const makeResponse = (body, contentType, status = 200) => {
      const ok = status >= 200 && status < 300
      const build = () => ({
        status,
        ok,
        type: 'basic',
        headers: { get: (key) => (key.toLowerCase() === 'content-type' ? contentType : null) },
        clone: build,
        text: async () => body,
      })
      return build()
    }
    const toKey = (input) => new URL(typeof input === 'string' ? input : input.url, ORIGIN).href
    const store = new Map()
    const bodies = {
      '/index.html': ['<!doctype html><title>cached</title>', 'text/html'],
      '/George_Ekramy_CV.pdf': ['%PDF-cached', 'application/pdf'],
      '/george-ekramy.vcf': ['BEGIN:VCARD', 'text/vcard'],
      '/assets/app.js': ['console.log(1)', 'text/javascript'],
      '/assets/ar-abc123.js': ['console.log("ar")', 'text/javascript'],
    }
    let online = true
    let localeFetches = 0
    const fetchImpl = async (input) => {
      if (!online) throw new TypeError('offline')
      const pathName = new URL(toKey(input)).pathname
      if (pathName === '/assets/ar-abc123.js') localeFetches++
      if (pathName === '/') return makeResponse('<!doctype html><title>fresh</title>', 'text/html')
      const hit = bodies[pathName]
      if (!hit) return makeResponse('not found', 'text/plain', 404)
      return makeResponse(hit[0], hit[1])
    }
    const matchCache = (input, options = {}) => {
      let key = toKey(input)
      if (options.ignoreSearch) {
        const url = new URL(key)
        url.search = ''
        key = url.href
      }
      return Promise.resolve(store.get(key))
    }
    const cache = {
      async addAll(list) {
        for (const entry of list) store.set(toKey(entry), await fetchImpl(entry))
      },
      async put(key, response) {
        store.set(toKey(key), response)
      },
      match: matchCache,
    }
    const caches = {
      async open() {
        return cache
      },
      match: matchCache,
    }
    const listeners = {}
    const self = {
      location: { origin: ORIGIN },
      clients: { claim: async () => {} },
      addEventListener: (type, fn) => {
        listeners[type] = fn
      },
    }
    new Function('self', 'caches', 'fetch', 'URL', serviceWorkerSource(entries, 'test', { ar: '/assets/ar-abc123.js' }))(
      self,
      caches,
      fetchImpl,
      URL,
    )
    let installing
    listeners.install({
      waitUntil: (promise) => {
        installing = promise
      },
    })
    await installing

    const dispatch = async (path, mode = 'cors', method = 'GET') => {
      let responded
      listeners.fetch({
        request: { url: ORIGIN + path, method, mode },
        respondWith: (promise) => {
          responded = promise
        },
      })
      return responded === undefined ? undefined : await responded
    }
    const dispatchMessage = async (data) => {
      let waited
      listeners.message({
        data,
        waitUntil: (promise) => {
          waited = promise
        },
      })
      if (waited) await waited
      return waited !== undefined
    }

    // Messages: malformed and unknown locales are ignored; the active locale is cached once.
    expect(await dispatchMessage(null)).toBe(false)
    expect(await dispatchMessage({ type: 'cache-locale', code: 'zz' })).toBe(false)
    expect(await dispatchMessage({ type: 'cache-locale', code: 'ar' })).toBe(true)
    expect(await store.get(`${ORIGIN}/assets/ar-abc123.js`).text()).toBe('console.log("ar")')
    expect(localeFetches).toBe(1)
    expect(await dispatchMessage({ type: 'cache-locale', code: 'ar' })).toBe(true)
    expect(localeFetches).toBe(1)

    // Online: a download click is a navigation too, but its PDF must not replace the cached page.
    online = true
    const downloaded = await dispatch('/George_Ekramy_CV.pdf', 'navigate')
    expect(downloaded.headers.get('content-type')).toBe('application/pdf')
    expect(await store.get(`${ORIGIN}/index.html`).text()).toContain('cached')

    // Online: a real page navigation refreshes the cached shell.
    const fresh = await dispatch('/', 'navigate')
    expect(await fresh.text()).toContain('fresh')
    expect(await store.get(`${ORIGIN}/index.html`).text()).toContain('fresh')

    // Offline: the page, the PDF and the vCard all come from the cache.
    online = false
    const offlinePage = await dispatch('/?utm=x', 'navigate')
    expect(await offlinePage.text()).toContain('fresh')
    const offlinePdf = await dispatch('/George_Ekramy_CV.pdf', 'navigate')
    expect(offlinePdf.headers.get('content-type')).toBe('application/pdf')
    expect(await offlinePdf.text()).toBe('%PDF-cached')
    const offlineVcf = await dispatch('/george-ekramy.vcf', 'navigate')
    expect(await offlineVcf.text()).toBe('BEGIN:VCARD')
    const offlineFetch = await dispatch('/George_Ekramy_CV.pdf')
    expect(await offlineFetch.text()).toBe('%PDF-cached')
    const offlineLocale = await dispatch('/assets/ar-abc123.js')
    expect(await offlineLocale.text()).toBe('console.log("ar")')
    expect(localeFetches).toBe(1)

    // The API is never intercepted.
    expect(await dispatch('/api/health')).toBeUndefined()
  })

  it('serves the service worker with revalidation instead of immutable caching', () => {
    const vercel = JSON.parse(fs.readFileSync(root('vercel.json'), 'utf8'))
    const rule = vercel.headers.find((h) => h.source === '/sw.js')
    expect(rule, 'vercel.json /sw.js rule').toBeTruthy()
    const cache = rule.headers.find((h) => h.key === 'Cache-Control')
    expect(cache.value).toBe('public, max-age=0, must-revalidate')
    const netlify = fs.readFileSync(root('public/_headers'), 'utf8')
    expect(netlify).toMatch(/\/sw\.js\r?\n\s+Cache-Control: public, max-age=0, must-revalidate/)
  })
})
