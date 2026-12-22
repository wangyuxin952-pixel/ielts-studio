import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 800000,
    chunkSizeWarningLimit: mode === 'offline' ? 2600 : 2100,
    rollupOptions: { output: { inlineDynamicImports: mode === 'offline' } },
  },
}))
