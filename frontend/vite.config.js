import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      }
    }
  },
  build: {
    outDir: 'dist',
    // Inline all assets under 100KB — no separate files to fetch
    assetsInlineLimit: 100000,
    rollupOptions: {
      output: {
        // Single JS chunk — one file to cache, one file to load
        manualChunks: undefined,
      }
    }
  },
  // Make sure fonts load from local in production
  base: './'
})
