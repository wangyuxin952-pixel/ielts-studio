import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    assetsInlineLimit: 800000,
    chunkSizeWarningLimit: 2100,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
