import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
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
})
