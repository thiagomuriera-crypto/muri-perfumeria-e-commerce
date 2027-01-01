import { defineConfig, loadEnv } from 'vite'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { configError } from './src/lib/config.ts'
export default defineConfig(({ mode }) => {
  // Netlify (o MURI_REAL=1) exige la configuración real completa: nunca se publica la demostración por error.
  const e = configError(loadEnv(mode, process.cwd(), 'VITE_'), !!(process.env.NETLIFY || process.env.MURI_REAL)); if (e) throw new Error('Configuración: ' + e)
  // Las pruebas usan precios fijos (tests/datos): cambiar la lista real no las rompe. Nunca entra en una tienda real.
  const datos = process.env.MURI_CATALOGO; if (datos && (process.env.NETLIFY || process.env.MURI_REAL)) throw new Error('MURI_CATALOGO es solo para pruebas.')
  const fijo = { name: 'catalogo-de-prueba', enforce: 'pre' as const, load: (id: string) => datos && id.endsWith('/src/data/catalogo.json') ? readFileSync(datos, 'utf8') : undefined }
  // Frascos recortados: fotos privadas que se suman al compilar, sin guardarlas en el repositorio.
  const lista = process.env.MURI_FRASCOS, frascos = { name: 'frascos-privados', enforce: 'pre' as const, load: (id: string) => lista && id.endsWith('/src/data/frascos.ts') ? 'export const FRASCOS = ' + JSON.stringify(JSON.parse(readFileSync(lista, 'utf8'))) : undefined }
  return { plugins: [react(), fijo, frascos], base: mode === 'preview' ? './' : '/', // Las tipografías van como archivo: la política de seguridad no admite fuentes incrustadas.
  build: { target: 'es2022', assetsInlineLimit: f => f.endsWith('.woff2') ? false : undefined } } })
