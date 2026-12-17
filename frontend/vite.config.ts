import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: process.env.AI_TUTOR_API_ORIGIN || 'http://127.0.0.1:8000', changeOrigin: true },
      '/uploads': { target: process.env.AI_TUTOR_API_ORIGIN || 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'katex': ['katex'],
          'mathlive': ['mathlive'],
          'lucide': ['lucide-react'],
        },
      },
    },
  },
})
