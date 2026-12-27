import type { OrderResult, Product } from './types.ts'
import { tierName } from './pricing.ts'
export const money = (n: number) => '$' + Math.round(n).toLocaleString('es-AR')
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
export const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
/** Solo deja pasar enlaces http(s): evita que un enlace cargado en el panel ejecute código. */
export const safeUrl = (u: string) => /^https?:\/\//i.test(u.trim()) ? u.trim() : ''
export const asset = (u: string) => /^(https?:|data:image\/|blob:)/.test(u) ? u : import.meta.env.BASE_URL + u.replace(/^\//, '')
const DELIVERY: Record<string, string> = { envio: 'Quiero que me lo envíen.', retiro: 'Quiero retirarlo en persona.' }
export function orderMessage(o: OrderResult, name: string, delivery: string) {
  return [`Hola, MURI.${name ? ` Soy ${name}.` : ''} Quiero realizar el siguiente pedido:`, '', ...o.items.map(i => `• ${i.qty}x ${i.title} — ${money(i.unit_price * i.qty)}${i.qty > 1 ? ` (${money(i.unit_price)} c/u)` : ''}`), '',
    `Cantidad total: ${plural(o.units)}.`, `Tarifa aplicada: ${tierName(o.tier)}.`, ...(o.savings > 0 ? [`Ahorro total: ${money(o.savings)}.`] : []), `Total del pedido: ${money(o.total)}.`, `Pedido N.º ${o.number}.`, '',
    ...(DELIVERY[delivery] ? [DELIVERY[delivery]] : []), 'Quiero coordinar el pago y la entrega.'].join('\n')
}
export const availability = (p: Product) => p.price_retail == null ? { k: 'ask', t: 'Consultar precio' } : p.stock == null ? { k: 'tbc', t: 'Stock a confirmar' } : p.stock === 0 ? { k: 'out', t: 'Sin stock' } : p.stock <= 3 ? { k: 'low', t: p.stock === 1 ? 'Última unidad' : `Últimas ${p.stock} unidades` } : { k: 'in', t: 'Disponible' }
/** Recién llegados en el orden del panel; los que todavía no se ordenaron van al final. */
export const newest = <T extends Pick<Product, 'slug' | 'is_new'>>(list: T[], order: string[] = []) => { const at = (p: T) => { const i = order.indexOf(p.slug); return i < 0 ? order.length : i }; return list.filter(p => p.is_new).sort((a, b) => at(a) - at(b)) }
export const buyable = (p: Product) => p.active && p.price_retail != null && p.stock !== 0
/** Reduce y pasa a WebP antes de subir. */
export async function shrink(file: File, max = 1400): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Usá una imagen JPG, PNG o WebP.')
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No se pudo procesar la imagen.')), 'image/webp', .85))
}
