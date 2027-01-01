import { cents } from './pricing.ts'
import type { Product } from './types.ts'
/** $63.000, o $49.087,50 si hay centavos: nunca se esconden. */
export const money = (n: number) => { const c = cents(n), d = c % 100 ? 2 : 0; return '$' + (c / 100).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }) }
/** Precio para editar o exportar: 63000 o 49087,50. */
export const priceText = (n: number | null) => n == null ? '' : Number.isNaN(n) ? 'NaN' : cents(n) % 100 ? n.toFixed(2).replace('.', ',') : String(n)
export const title = (p: Pick<Product, 'brand' | 'name'>) => `${p.brand} ${p.name}`
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** Búsqueda sin acentos, mayúsculas ni signos: cada palabra tiene que aparecer en algún dato del perfume. */
const plain = (s: string) => norm(s).replace(/['’`´.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
export function finder(q: string) {
  const w = plain(q).split(' ').filter(Boolean)
  return (p: Product) => { if (!w.length) return true; const t = plain([p.brand, p.name, p.gender, p.family, p.concentration, p.ml && `${p.ml}ml`, ...p.notes_top, ...p.notes_heart, ...p.notes_base].filter(Boolean).join(' ')); return w.every(x => t.includes(x)) || plain(title(p)).replace(/ /g, '').includes(w.join('')) }
}
export const slugify = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const plural = (n: number) => `${n} ${n === 1 ? 'perfume' : 'perfumes'}`
/** +54 9 11 1234 5678: para revisar el destino de un vistazo. */
export const phoneText = (n: string) => { const d = n.replace(/\D/g, ''); return '+' + (/^549\d{10}$/.test(d) ? `54 9 ${d.slice(3, 5)} ${d.slice(5, 9)} ${d.slice(9)}` : d) }
/** +54 9 11 •••• ••78: para mostrar o fotografiar la pantalla sin publicar el número. */
const hide = (d: string) => d.slice(0, 5) + '•'.repeat(Math.max(0, d.length - 7)) + d.slice(-2)
export const phoneMask = (n: string) => { const d = hide(n.replace(/\D/g, '')); return `+${d.slice(0, 2)} ${d[2]} ${d.slice(3, 5)} ${d.slice(5, 9)} ${d.slice(9)}` }
export const linkMask = (url: string) => url.replace(/(wa\.me\/)(\d+)/, (_, a, d) => a + hide(d))
export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
/** Solo deja pasar enlaces http(s): evita que un enlace cargado en el panel ejecute código. */
export const safeUrl = (u: string) => /^https?:\/\//i.test(u.trim()) ? u.trim() : ''
export const asset = (u: string) => /^(https?:|data:image\/|blob:)/.test(u) ? u : import.meta.env.BASE_URL + u.replace(/^\//, '')
/** Sin unidades dice "Sin stock" aunque tampoco tenga precio: es lo que el cliente necesita saber. */
export const availability = (p: Product) => p.stock === 0 ? { k: 'out', t: 'Sin stock' } : p.price_retail == null ? { k: 'ask', t: 'Consultar precio' } : p.stock == null ? { k: 'tbc', t: 'Disponibilidad a confirmar' } : p.stock <= 3 ? { k: 'low', t: p.stock === 1 ? 'Última unidad' : `Últimas ${p.stock} unidades` } : { k: 'in', t: 'Disponible' }
/** Recién llegados en el orden del panel; los que todavía no se ordenaron van al final. */
export const newest = <T extends Pick<Product, 'slug' | 'is_new'>>(list: T[], order: string[] = []) => { const at = (p: T) => { const i = order.indexOf(p.slug); return i < 0 ? order.length : i }; return list.filter(p => p.is_new).sort((a, b) => at(a) - at(b)) }
export const buyable = (p: Product) => p.active && p.price_retail != null && p.stock !== 0
/** Reduce y pasa a WebP antes de subir. `min`: lado mayor mínimo, para que una foto de producto no salga borrosa. */
export async function shrink(file: File, max = 1400, min = 0): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Usá una imagen JPG, PNG o WebP.')
  if (file.size > 20e6) throw new Error('La imagen supera los 20 MB.')
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Ese archivo no es una imagen válida.') }), big = Math.max(bmp.width, bmp.height)
  if (bmp.width * bmp.height > 60e6) { bmp.close(); throw new Error('La imagen tiene demasiados píxeles. Exportala de hasta 8000 px.') }
  if (big < min) { bmp.close(); throw new Error(`La imagen mide ${big} px de lado: es muy chica. Usá una de al menos ${min} px.`) }
  const k = Math.min(1, max / big), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close() // un PNG transparente queda sobre blanco
  // Se vuelve a dibujar, así que no viajan ni la ubicación ni otros datos de la foto. Safari no genera WebP: ahí se usa JPG.
  const as = (t: string) => new Promise<Blob | null>(ok => c.toBlob(ok, t, .85)); let b = await as('image/webp'); if (b?.type !== 'image/webp') b = await as('image/jpeg')
  if (!b) throw new Error('No se pudo procesar la imagen.'); return b
}
