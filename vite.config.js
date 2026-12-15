import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Preload the two Latin font files the first paint needs, so text does not reflow when they arrive.
const preloadFonts = () => ({
  name: 'preload-latin-fonts',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      if (!ctx.bundle) return html
      const tags = Object.keys(ctx.bundle)
        .filter((f) => /(inter|jetbrains-mono)-latin-wght-normal-.*\.woff2$/.test(f))
        .map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${f}">`)
        .join('\n    ')
      return html.replace('</head>', `    ${tags}\n  </head>`)
    },
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), preloadFonts()],
  build: {
    target: 'es2020',
    cssMinify: 'lightningcss',
    sourcemap: false,
    assetsInlineLimit: 0, // keep fonts as files: the CSP only allows font-src 'self', not data: URIs
    chunkSizeWarningLimit: 700,
  },
  test: { environment: 'jsdom', globals: true, include: ['tests/**/*.test.{js,jsx}'] },
  server: {
    port: 5173,
    strictPort: false,
  },
  preview: {
    port: 4173,
    strictPort: false,
  },
})
