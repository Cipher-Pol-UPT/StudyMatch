import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// what a page may load and from where (#618). only our own origin, plus what the app really uses from outside:
// Google Fonts, GIPHY (search and the GIFs), the Spotify player on profiles, and blob:/data: for photo previews,
// downloads and the 3D map. frame-ancestors stops other sites from framing StudyMatch
const csp = (dev: boolean) => [
  "default-src 'self'",
  // vite's dev server puts the hot reload in an inline script and the css in inline <style> tags,
  // the built app has neither, so only dev allows them. the 3D map's model decoder is WebAssembly, which
  // 'wasm-unsafe-eval' lets run without allowing eval for javascript
  `script-src 'self' 'wasm-unsafe-eval'${dev ? " 'unsafe-inline'" : ''}`,
  `style-src 'self' https://fonts.googleapis.com${dev ? " 'unsafe-inline'" : ''}`,
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.giphy.com",
  "media-src 'self' blob:",
  "connect-src 'self' https://api.giphy.com",
  "worker-src 'self' blob:",
  'frame-src https://open.spotify.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const headers = (dev: boolean) => ({
  'Content-Security-Policy': csp(dev),
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: headers(true),
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        rewrite: path => path.replace(/^\/api/, ''),
        // also forwards the chat websocket (/api/ws)
        ws: true,
      },
    },
  },
  // what gets hosted, so the strict policy
  preview: {
    headers: headers(false),
  },
})
