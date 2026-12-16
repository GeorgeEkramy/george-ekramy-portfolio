// Chrome's download manager bypasses the service worker, so a precached PDF or vCard
// still fails from an <a download> click while offline. When the browser reports that it
// is offline, intercept those same-origin clicks and save the cached bytes as a blob.
// Online clicks keep the native download path untouched.

export function installOfflineDownloads(
  doc = document,
  nav = navigator,
  cacheStorage = typeof caches === 'undefined' ? undefined : caches,
  view = window,
) {
  if (!doc?.addEventListener || !cacheStorage?.match) return () => {}

  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    if (nav.onLine !== false) return

    const anchor = event.target?.closest?.('a[download][href]')
    if (!anchor) return

    let url
    try {
      url = new URL(anchor.getAttribute('href'), doc.location.href)
    } catch {
      return
    }
    if (url.origin !== doc.location.origin) return
    // The temporary blob link below bubbles through this same listener; leave it alone.
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return

    event.preventDefault()
    const filename = anchor.getAttribute('download') || decodeURIComponent(url.pathname.split('/').pop() || '')

    cacheStorage
      .match(url.href, { ignoreSearch: true })
      .then((cached) => (cached ? cached.blob() : null))
      .then((blob) => {
        if (!blob) return
        const objectUrl = view.URL.createObjectURL(blob)
        const link = doc.createElement('a')
        link.href = objectUrl
        link.download = filename
        link.rel = 'noopener'
        link.style.display = 'none'
        doc.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(() => view.URL.revokeObjectURL(objectUrl), 30000)
      })
      .catch(() => {})
  }

  doc.addEventListener('click', onClick)
  return () => doc.removeEventListener('click', onClick)
}
