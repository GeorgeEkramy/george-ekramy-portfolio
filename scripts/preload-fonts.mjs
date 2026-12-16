// Font preload plugin, kept free of Vite imports so the test can load it without esbuild.
export const PRELOAD_FONT_PATTERN = /(inter|jetbrains-mono)-latin-wght-normal-.*\.woff2$/

// Preload the two Latin font files the first paint needs, so text does not reflow when they arrive.
// Sorted: Rollup's bundle key order can vary between builds, and index.html is part of the
// service worker's content hash, so an unsorted list made identical builds differ.
export function preloadFontTags(bundle) {
  return Object.keys(bundle)
    .filter((file) => PRELOAD_FONT_PATTERN.test(file))
    .sort()
    .map((file) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${file}">`)
}

export function preloadFonts() {
  return {
    name: 'preload-latin-fonts',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html
        const tags = preloadFontTags(ctx.bundle).join('\n    ')
        return html.replace('</head>', `    ${tags}\n  </head>`)
      },
    },
  }
}
