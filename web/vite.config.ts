import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Single-page app served from the custom domain root (no router, no 404s).
export default defineConfig({
  base: '/',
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
