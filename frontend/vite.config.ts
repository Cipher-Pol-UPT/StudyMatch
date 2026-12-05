import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// CSP, X-Frame-Options and nosniff on every page and file (#618)
import { securityHeaders } from './src/securityHeaders.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: securityHeaders(true),
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        rewrite: path => path.replace(/^\/api/, ''),
        // also forwards the chat websocket (/api/ws)
        ws: true,
        // the user's ip in X-Forwarded-For, the backend limits failed logins by it (#617)
        xfwd: true,
      },
    },
  },
  // what gets hosted, so the strict policy
  preview: {
    headers: securityHeaders(false),
  },
})
