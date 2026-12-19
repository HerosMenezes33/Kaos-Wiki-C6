import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  worker: {
    format: 'es',
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:4173',
    },
  },
  preview: {
    proxy: {
      '/api': 'http://127.0.0.1:4173',
    },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'data-platform': ['./src/data/platform.json'],
          'data-mechanics': ['./src/data/mechanics.json'],
          'data-sets': ['./src/data/sets.json'],
          'data-atlas': ['./src/data/atlas.json'],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      thresholds: { lines: 70, functions: 70, statements: 70, branches: 60 },
    },
  },
})
