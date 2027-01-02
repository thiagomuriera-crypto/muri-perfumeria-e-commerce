// Títulos, descripciones, direcciones y datos estructurados. Los usan la web y el prerenderizado: dicen siempre lo mismo.
import type { Product } from './types.ts'
import { title } from './util.ts'
export interface Meta { title: string; description: string; /** Dirección propia de la página; vacía si no debe ofrecerse a los buscadores. */ path: string }
const BRAND = ' | MURI Perfumería', clip = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= 160 ? t : t.slice(0, 157).replace(/\s+\S*$/, '') + '…' }
export const HOME: Meta = { title: 'MURI Perfumería', description: 'Perfumes árabes y de diseñador originales. Precio mayorista desde 3 unidades combinando los que quieras. Envíos nacionales a cotizar.', path: '/' }
export const CATALOG: Meta = { title: 'Catálogo de perfumes' + BRAND, description: 'Todos los perfumes de MURI: originales, con buscador, filtros por marca y precio mayorista desde 3 unidades combinadas.', path: '/catalogo' }
export const MISSING: Meta = { title: 'No encontramos esa página' + BRAND, description: 'Mirá el catálogo de perfumes árabes y de diseñador de MURI.', path: '' }
export const categoryMeta = (c: { slug: string; name: string }): Meta => ({ title: c.name + BRAND, description: clip(`${c.name} en MURI: originales, con precio mayorista desde 3 unidades combinadas y envíos nacionales a cotizar.`), path: '/catalogo/' + c.slug })
/** Concentración y contenido distinguen versiones con el mismo nombre. Solo si están verificados. */
export function productMeta(p: Product): Meta {
  const t = title(p), extra = [p.concentration, p.ml && p.ml + ' ml'].filter(Boolean).join(' ')
  return { title: (extra ? `${t}, ${extra}` : t) + BRAND, description: clip(p.description || `${extra ? `${t}, ${extra}` : t}. Original, con precio mayorista desde 3 perfumes combinados y envíos nacionales a cotizar.`), path: '/producto/' + p.slug }
}
/** Sin reseñas ni puntajes: no hay. Precio y disponibilidad van solo con `live`, leídos en el momento: escritos en el archivo quedarían viejos con la primera venta. */
export function productLd(p: Product, site: string, live: boolean) {
  const m = productMeta(p), abs = (u: string) => /^https?:/.test(u) ? u : `${site}/${u}`, pics = p.photo_real && !p.photo_ai ? p.images.filter(u => !u.startsWith('data:')) : []
  return { '@context': 'https://schema.org', '@type': 'Product', name: title(p), description: m.description, brand: { '@type': 'Brand', name: p.brand }, ...(site ? { url: site + m.path } : {}), ...(pics.length && (site || /^https?:/.test(pics[0])) ? { image: pics.map(abs) } : {}),
    ...(live && p.price_retail != null ? { offers: { '@type': 'Offer', priceCurrency: 'ARS', price: p.offer_price ?? p.price_retail, ...(site ? { url: site + m.path } : {}), ...(p.stock == null ? {} : { availability: `https://schema.org/${p.stock ? 'InStock' : 'OutOfStock'}` }) } } : {}) }
}
