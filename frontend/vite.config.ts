import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { STUDYMATCH_DEV_API_TARGET } = loadEnv(mode, process.cwd(), 'STUDYMATCH_')
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target: STUDYMATCH_DEV_API_TARGET || 'http://localhost:8080',
          rewrite: path => path.replace(/^\/api/, ''),
          // also forwards the chat websocket (/api/ws)
          ws: true,
        },
      },
    },
  }
})
