// Se usa al compilar (vite.config.ts): la versión real no se genera a medias ni con una clave secreta.
export function configError(env: Record<string, string | undefined>, real: boolean): string {
  const url = env.VITE_SUPABASE_URL?.trim() ?? '', key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  const odd = Object.keys(env).find(k => k.startsWith('VITE_') && env[k] && /SERVICE|SECRET|PASSWORD/i.test(k)); if (odd) return `${odd} quedaría a la vista en la web. Quitala.`
  if (!url && !key) return real ? 'Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Sin ellas se publicaría la demostración, con el panel abierto.' : ''
  if (!url || !key) return `Falta ${url ? 'VITE_SUPABASE_PUBLISHABLE_KEY' : 'VITE_SUPABASE_URL'}. Cargá las dos o ninguna.`
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) return 'VITE_SUPABASE_URL tiene que ser la dirección https del proyecto.'
  let role = ''; try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role } catch { /* no es una clave con ese formato */ }
  if (key.startsWith('sb_secret_') || role === 'service_role') return 'Esa clave es secreta y da acceso total. Usá la clave pública (publishable).'
  return ['prueba', 'produccion'].includes(env.VITE_MURI_ETAPA ?? '') ? '' : 'Falta VITE_MURI_ETAPA: "prueba" (nunca abre WhatsApp y pide clave para entrar) o "produccion".'
}
