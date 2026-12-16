import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { preloadFonts } from './scripts/preload-fonts.mjs'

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
