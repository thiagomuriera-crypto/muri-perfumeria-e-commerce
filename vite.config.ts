import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => ({ plugins: [react()], base: mode === 'preview' ? './' : '/', build: { target: 'es2022' } }))
