// Reglas de los productos. La función save_products y las restricciones de la base aplican las mismas.
import { cents } from './pricing.ts'
import type { Product } from './types.ts'
import { slugify, title } from './util.ts'
export const FIELDS = ['brand', 'name', 'category', 'gender', 'family', 'concentration', 'ml', 'description', 'notes_top', 'notes_heart', 'notes_base', 'intensity', 'longevity', 'occasions', 'price_retail', 'price_wholesale', 'price_advanced', 'offer_price', 'offer_ok', 'stock', 'active', 'featured', 'is_new', 'bestseller', 'images', 'photo_real', 'photo_ai', 'photo_alt'] as const
type Field = typeof FIELDS[number]
/** Un cambio lleva solo los campos tocados y el valor que se veía: si otro lo modificó (por ejemplo, una venta), se rechaza. */
export interface Change { slug: string; import_key?: string; isNew?: boolean; remove?: boolean; was: Partial<Product>; set: Partial<Product> }
export const EMPTY: Product = { slug: '', import_key: '', brand: '', name: '', category: 'arabes', gender: null, family: null, concentration: null, ml: null, description: null, notes_top: [], notes_heart: [], notes_base: [], intensity: null, longevity: null, occasions: [], price_retail: null, price_wholesale: null, price_advanced: null, offer_price: null, offer_ok: false, stock: null, active: false, featured: false, is_new: false, bestseller: false, images: [], photo_real: false, photo_ai: false, photo_alt: null }
const MAX = { price: 99_999_999.99, stock: 99_999 }, val = (p: Partial<Product>, k: Field) => p[k] ?? (k === 'offer_ok' || k === 'photo_real' || k === 'photo_ai' ? false : null), same = (a: unknown, b: unknown) => Number.isNaN(a) || Number.isNaN(b) ? Object.is(a, b) : JSON.stringify(a) === JSON.stringify(b)
const pick = (p: Partial<Product>, ks: readonly Field[]) => Object.fromEntries(ks.map(k => [k, val(p, k)])) as Partial<Product>
export function diff(a: Product, b: Product): Change | null { const ks = FIELDS.filter(k => !same(val(a, k), val(b, k))); return ks.length ? { slug: a.slug, was: pick(a, ks), set: pick(b, ks) } : null }
export const creation = (p: Product): Change => ({ slug: p.slug, import_key: p.import_key, isNew: true, was: {}, set: pick(p, FIELDS) })
/** Tras un choque: quedan los cambios propios, menos los campos que otro modificó. */
export const rebase = (was: Partial<Product>, set: Partial<Product>, now: Product) => pick({ ...set }, FIELDS.filter(k => k in set && same(val(was, k), val(now, k))))
export const inverse = (l: Change[]): Change[] => l.map(c => c.isNew ? { slug: c.slug, remove: true, was: c.set, set: {} } : { slug: c.slug, was: c.set, set: c.was })

/** Deshacer sin pisar: lo que cambió después de importar (una venta, otra edición) queda como está y se informa. */
export function undoable(done: Change[], now: Product[]) {
  const skipped: string[] = [], changes = inverse(done).flatMap((c): Change[] => {
    const p = now.find(x => x.slug === c.slug), t = p ? title(p) : c.slug; if (!p) { skipped.push(`${t}: ya no existe`); return [] }
    const moved = (Object.keys(c.was) as Field[]).filter(k => !same(val(c.was, k), val(p, k)))
    if (c.remove) { if (moved.length) { skipped.push(`${t}: se editó después de importarlo, no se elimina`); return [] } return [c] }
    if (moved.length) skipped.push(`${t}: ${moved.length === 1 ? 'un dato cambió' : `${moved.length} datos cambiaron`} después de importar y ${moved.length === 1 ? 'queda' : 'quedan'} como ${moved.length === 1 ? 'está' : 'están'}`)
    const ks = (Object.keys(c.set) as Field[]).filter(k => !moved.includes(k)); return ks.length ? [{ slug: c.slug, was: pick(c.was, ks), set: pick(c.set, ks) }] : []
  })
  return { changes, skipped }
}

/** Entero escrito a mano: vacío = null; "63.000" vale; "-5", "10,5" o letras = NaN, nunca se corrigen en silencio. */
export const whole = (s: string): number | null => { const t = s.replace(/[\s$]/g, ''); return !t ? null : /^(\d+|\d{1,3}(\.\d{3})+)$/.test(t) ? Number(t.replace(/\./g, '')) : NaN }
/** Precio escrito a mano, con coma para los centavos: "49.087,50". Un punto decimal es ambiguo y se rechaza. */
export const price = (s: string): number | null => { const m = s.replace(/[\s$]/g, '').match(/^([\d.]+)(?:,(\d{1,2}))?$/), n = m && whole(m[1]); return !s.replace(/[\s$]/g, '') ? null : n == null || Number.isNaN(n) ? NaN : cents(Number(`${n}.${m![2] ?? 0}`)) / 100 }
const centOk = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-4
/** Solo imágenes propias: las de la web, las subidas al depósito de MURI o, en la demostración, las guardadas en el navegador. */
export const imageOk = (u: string) => /^img\/[\w-]+(\.[\w-]+)*\.(webp|png|jpe?g)$/.test(u) || /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/imagenes\/[\w-]+\.(webp|png|jpe?g)$/.test(u) || /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(u)
/** Lo que falta para vender. `null` es "no se sabe"; un stock en 0 sí es un dato. */
export const gaps = (p: Pick<Product, 'price_retail' | 'stock'>) => [...p.price_retail == null ? ['sin precio'] : [], ...p.stock == null ? ['stock sin cargar'] : []]
/** Publicar algo incompleto, o dejar sin precio algo publicado, se confirma aparte. */
export const risky = (was: Product | null, now: Product) => now.active && (!was?.active ? gaps(now).length > 0 : was.price_retail != null && now.price_retail == null)
/** Hay foto confirmada para mostrar. Puede ser ilustrativa: ver `drawn`. */
export const realPhoto = (p: Product) => p.images.length > 0 && !!p.photo_real
/** Se muestra, pero pasó por IA: lleva el aviso y no cuenta como foto real. */
export const drawn = (p: Product) => realPhoto(p) && !!p.photo_ai

const near = (a: unknown, b: unknown) => a == null || b == null || slugify(String(a)) === slugify(String(b))
/** Misma marca y nombre, salvo que contenido o concentración los distingan claramente. */
export const duplicateOf = (p: Product, list: Product[]) => list.find(x => x.slug !== p.slug && slugify(title(x)) === slugify(title(p)) && near(x.ml, p.ml) && near(x.concentration, p.concentration))
/** Identificador estable: se crea una vez y no cambia aunque después se edite el nombre. */
export function newSlug(p: Product, list: Product[]) { const base = slugify(title(p)), used = (s: string) => list.some(x => x.slug === s || x.import_key === s); return [base, slugify(`${base} ${p.concentration ?? ''} ${p.ml ? p.ml + 'ml' : ''}`)].find(s => !used(s)) ?? '' }

export function productError(p: Product, categories?: string[]): string | null {
  const len = (v: string | null, n: number) => (v ?? '').length > n
  if (!p.brand.trim() || !p.name.trim()) return 'faltan la marca o el nombre'
  if (len(p.brand, 80) || len(p.name, 160) || len(p.concentration, 40) || len(p.family, 80) || len(p.intensity, 60) || len(p.longevity, 80) || len(p.description, 4000) || len(p.photo_alt ?? null, 160)) return 'hay un texto demasiado largo'
  if (categories && !categories.includes(p.category)) return 'la categoría no existe'
  if (p.gender != null && !['femenino', 'masculino', 'unisex'].includes(p.gender)) return 'el género tiene que ser femenino, masculino o unisex'
  if (p.ml != null && !(Number.isInteger(p.ml) && p.ml >= 1 && p.ml <= 1000)) return 'el contenido va de 1 a 1000 ml'
  for (const [k, l] of [['price_retail', 'precio minorista'], ['price_wholesale', 'precio mayorista'], ['price_advanced', 'precio desde 6'], ['offer_price', 'precio de oferta']] as const) { const v = p[k]; if (v != null && !(v >= 1 && v <= MAX.price && centOk(v))) return `el ${l} tiene que ser mayor que cero, con coma para los centavos (49.087,50), o quedar vacío` }
  if (p.stock != null && !(Number.isInteger(p.stock) && p.stock >= 0 && p.stock <= MAX.stock)) return 'el stock tiene que ser 0 o un número entero, o quedar vacío si no lo sabés'
  const { price_retail: r, price_wholesale: w, price_advanced: a, offer_price: o } = p
  if (r == null && (w != null || a != null || o != null)) return 'falta el precio minorista'
  if (w != null && w > r!) return 'el precio mayorista supera al minorista'
  if (a != null && a > (w ?? r!)) return 'el precio desde 6 supera al mayorista'
  if (o != null && o >= r!) return 'la oferta tiene que ser menor al precio minorista'
  if (o != null && !p.offer_ok) return 'confirmá que la oferta es real y está vigente, o quitala'
  if (p.images.length > 8) return 'entran hasta 8 fotos'
  if (!p.images.every(imageOk)) return 'hay una imagen que no se subió desde el panel'
  return null
}
/** Todo o nada: si un cambio no se puede aplicar, no se aplica ninguno. Es lo que hace save_products en la base. */
export function applyChanges(list: Product[], changes: Change[], categories: string[], sold: (slug: string) => boolean): Product[] {
  let out = [...list]; if (new Set(changes.map(c => c.slug)).size !== changes.length) throw new Error('PRODUCTO_REPETIDO')
  for (const c of changes) {
    const i = out.findIndex(p => p.slug === c.slug), old = out[i]
    if (c.isNew) { if (old || out.some(p => p.import_key === c.import_key)) throw new Error('PRODUCTO_DUPLICADO: ' + title({ ...EMPTY, ...c.set })); out.push({ ...EMPTY, ...c.set, slug: c.slug, import_key: c.import_key ?? c.slug, created_at: new Date().toISOString() }); continue }
    if (!old) throw new Error('PRODUCTO_INEXISTENTE')
    if (c.remove) { if (FIELDS.some(k => k in c.was && !same(val(old, k), val(c.was, k)))) throw new Error('CAMBIO_MIENTRAS: ' + title(old)); if (sold(c.slug)) throw new Error('TIENE_HISTORIAL: ' + title(old)); out = out.filter(p => p !== old); continue }
    if (FIELDS.some(k => k in c.set && !same(val(old, k), val(c.was, k)))) throw new Error('CAMBIO_MIENTRAS: ' + title(old))
    out[i] = { ...old, ...pick(c.set, FIELDS.filter(k => k in c.set)) }
  }
  for (const c of changes) { const p = out.find(x => x.slug === c.slug); if (!p) continue; const e = productError(p, categories); if (e) throw new Error(`${title(p)}: ${e}.`); if (duplicateOf(p, out)) throw new Error('PRODUCTO_DUPLICADO: ' + title(p)) }
  return out
}
