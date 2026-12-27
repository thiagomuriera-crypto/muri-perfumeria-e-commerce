import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => ({ plugins: [react()], base: mode === 'preview' ? './' : '/', // Las tipografías van como archivo: la política de seguridad no admite fuentes incrustadas.
  build: { target: 'es2022', assetsInlineLimit: f => f.endsWith('.woff2') ? false : undefined } }))
