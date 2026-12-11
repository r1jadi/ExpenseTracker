/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // On Vercel the API lives on another host (Render), so the build needs to know where.
  if (process.env.VERCEL && !env.VITE_API_URL) {
    throw new Error('VITE_API_URL is not set. Add it in Vercel → Project → Settings → Environment Variables (e.g. https://expense-tracker-api.onrender.com).')
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      // During development, /api is forwarded to the local API, so no CORS setup is needed.
      proxy: { '/api': { target: env.API_URL ?? 'http://localhost:5286', changeOrigin: true } },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  }
})
