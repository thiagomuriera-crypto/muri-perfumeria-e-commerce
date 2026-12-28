// Candado del sitio de prueba: corre en Netlify antes de entregar cualquier página, archivo o imagen.
// Solo se abre sin clave cuando la etapa es exactamente "produccion". Si falta un dato o algo falla, el sitio queda cerrado.
// La clave se carga en Netlify como MURI_CLAVE_PRUEBA (secreta, sin el prefijo VITE_). Nunca en el código.
const say = (status, text, more = {}) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', ...more } })
const hash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))
export default async function candado(req) {
  const env = k => globalThis.Netlify.env.get(k) ?? ''
  if (env('VITE_MURI_ETAPA') === 'produccion') return
  const key = env('MURI_CLAVE_PRUEBA'); if (key.length < 16) return say(503, 'Sitio de prueba de MURI cerrado: falta configurar el acceso.')
  let given = ''; try { const m = /^Basic (.+)$/i.exec(req.headers.get('authorization') ?? ''); if (m) given = new TextDecoder().decode(Uint8Array.from(atob(m[1]), c => c.charCodeAt(0))) } catch { /* encabezado mal formado: vale como sin clave */ }
  const [a, b] = await Promise.all([hash(given), hash('muri:' + key)]); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]
  if (d) return say(401, 'Sitio de prueba de MURI. Hace falta la clave.', { 'www-authenticate': 'Basic realm="MURI prueba", charset="UTF-8"' })
}
export const config = { path: '/*', onError: 'fail' }
