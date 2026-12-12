import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // BACKEND_URL from the shell or .env (API_URL is the older name, still accepted).
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const backend = (env.BACKEND_URL || env.API_URL || 'http://localhost:8080').replace(/\/+$/, '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/v1': { target: backend, changeOrigin: true },
      },
    },
  }
})
