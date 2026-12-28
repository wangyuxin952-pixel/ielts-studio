import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    // Online OCR is lazy. Standalone copies include both engine and English model.
    assetsInlineLimit: (name, bytes) =>
      (mode === 'offline' && /(?:tesseract-core-lstm\.wasm\.js|eng\.traineddata\.gz)$/.test(name)) ||
      bytes.length < 800000,
    chunkSizeWarningLimit: mode === 'offline' ? 12000 : 2100,
    rollupOptions: { output: { inlineDynamicImports: mode === 'offline' } },
  },
}))
