import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Single-page app under /maya-studio/ on GitHub Pages (no router, no 404s).
export default defineConfig({
  base: '/maya-studio/',
  plugins: [react()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
