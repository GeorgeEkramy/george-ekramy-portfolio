import { installOfflineDownloads } from '../src/offline-downloads.js'

const attach = (href, download = 'file.bin') => {
  const anchor = document.createElement('a')
  anchor.setAttribute('href', href)
  if (download !== null) anchor.setAttribute('download', download)
  anchor.textContent = 'Download'
  document.body.appendChild(anchor)
  return anchor
}

const click = (anchor, init = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  anchor.dispatchEvent(event)
  return event
}

const fakeCache = (response) => ({
  match: vi.fn(async () => response),
})

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('offline downloads', () => {
  it('serves a cached file as a blob when the browser is offline', async () => {
    const anchor = attach('/George_Ekramy_CV.pdf', 'George_Ekramy_CV.pdf')
    const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' })
    const cacheStorage = fakeCache({ blob: async () => blob })
    const view = { URL: { createObjectURL: vi.fn(() => 'blob:cached-pdf'), revokeObjectURL: vi.fn() } }
    const clicks = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      clicks.push({ href: this.getAttribute('href'), download: this.getAttribute('download') })
    })
    const remove = installOfflineDownloads(document, { onLine: false }, cacheStorage, view)

    const event = click(anchor)

    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(clicks).toHaveLength(1))
    expect(cacheStorage.match).toHaveBeenCalledWith(new URL('/George_Ekramy_CV.pdf', document.location.href).href, {
      ignoreSearch: true,
    })
    expect(view.URL.createObjectURL).toHaveBeenCalledWith(blob)
    expect(clicks[0]).toEqual({ href: 'blob:cached-pdf', download: 'George_Ekramy_CV.pdf' })
    expect(document.body.querySelectorAll('a[download="George_Ekramy_CV.pdf"]')).toHaveLength(1)
    remove()
  })

  it('leaves online clicks, cross-origin links, plain links and modified clicks to the browser', () => {
    const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const onlineCache = fakeCache({ blob: async () => new Blob(['pdf']) })
    const removeOnline = installOfflineDownloads(document, { onLine: true }, onlineCache, window)
    const sameOrigin = attach('/George_Ekramy_CV.pdf', 'George_Ekramy_CV.pdf')
    expect(click(sameOrigin).defaultPrevented).toBe(false)
    expect(onlineCache.match).not.toHaveBeenCalled()
    expect(spy).not.toHaveBeenCalled()
    removeOnline()

    const offlineCache = fakeCache({ blob: async () => new Blob(['pdf']) })
    const removeOffline = installOfflineDownloads(document, { onLine: false }, offlineCache, window)
    const foreign = attach('https://example.com/CV.pdf', 'CV.pdf')
    const plain = attach('/george-ekramy.vcf', null)
    const blobLink = attach(`blob:${document.location.origin}/cached-pdf`, 'George_Ekramy_CV.pdf')
    expect(click(foreign).defaultPrevented).toBe(false)
    expect(click(plain).defaultPrevented).toBe(false)
    expect(click(blobLink).defaultPrevented).toBe(false)
    expect(click(sameOrigin, { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(offlineCache.match).not.toHaveBeenCalled()
    removeOffline()
  })

  it('does nothing when nothing is cached and removes its listener on cleanup', async () => {
    const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const cacheStorage = fakeCache(undefined)
    const view = { URL: { createObjectURL: vi.fn(), revokeObjectURL: vi.fn() } }
    const anchor = attach('/george-ekramy.vcf', 'George_Ekramy.vcf')
    const remove = installOfflineDownloads(document, { onLine: false }, cacheStorage, view)

    expect(click(anchor).defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(cacheStorage.match).toHaveBeenCalled())
    await Promise.resolve()
    expect(view.URL.createObjectURL).not.toHaveBeenCalled()
    expect(spy).not.toHaveBeenCalled()

    remove()
    expect(click(anchor).defaultPrevented).toBe(false)
    expect(cacheStorage.match).toHaveBeenCalledTimes(1)
  })
})
