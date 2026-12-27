import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { configError } from './src/lib/config.ts'
export default defineConfig(({ mode }) => {
  // Netlify (o MURI_REAL=1) exige la configuración real completa: nunca se publica la demostración por error.
  const e = configError(loadEnv(mode, process.cwd(), 'VITE_'), !!(process.env.NETLIFY || process.env.MURI_REAL)); if (e) throw new Error('Configuración: ' + e)
  return { plugins: [react()], base: mode === 'preview' ? './' : '/', // Las tipografías van como archivo: la política de seguridad no admite fuentes incrustadas.
  build: { target: 'es2022', assetsInlineLimit: f => f.endsWith('.woff2') ? false : undefined } } })
