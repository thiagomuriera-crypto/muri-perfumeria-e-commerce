import type { Product } from './types.ts'
import { slugify, title } from './util.ts'
type Cell = string | number | boolean | Date | null | undefined
export interface Row { line: number; name: string; brand?: string; category?: string; retail?: number; wholesale?: number; advanced?: number; offer?: number; stock?: number; ml?: number; concentration?: string; gender?: string; family?: string; bad?: string }
// Las columnas de costo o ganancia no figuran acá a propósito: se ignoran y nunca se guardan.
const COLS: Record<string, keyof Row> = { producto: 'name', nombre: 'name', perfume: 'name', marca: 'brand', categoria: 'category', 'precio-minorista': 'retail', minorista: 'retail', 'precio-mayorista': 'wholesale', mayorista: 'wholesale', 'precio-mayorista-avanzado': 'advanced', 'mayorista-avanzado': 'advanced', 'precio-avanzado': 'advanced', 'precio-oferta': 'offer', oferta: 'offer', stock: 'stock', ml: 'ml', mililitros: 'ml', concentracion: 'concentration', genero: 'gender', 'familia-olfativa': 'family', familia: 'family' }
const NUM = new Set(['retail', 'wholesale', 'advanced', 'offer', 'stock', 'ml'])
const num = (c: Cell) => { if (typeof c === 'number') return c; let s = String(c).replace(/[$\s]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); return Number(s) }
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, ''), sep = (t.split('\n')[0].match(/;/g)?.length ?? 0) > (t.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',', out: string[][] = [[]]; let cur = '', q = false
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c } else if (c === '"') q = true; else if (c === sep) { out.at(-1)!.push(cur); cur = '' } else if (c === '\n') { out.at(-1)!.push(cur.replace(/\r$/, '')); cur = ''; out.push([]) } else cur += c }
  out.at(-1)!.push(cur.replace(/\r$/, '')); return out
}
export function parseRows(rows: Cell[][]): Row[] {
  const h = rows.findIndex(r => r.some(c => COLS[slugify(String(c ?? ''))] === 'name')); if (h < 0) throw new Error('No encontramos la columna PRODUCTO (o NOMBRE) en el archivo.')
  const keys = rows[h].map(c => COLS[slugify(String(c ?? ''))])
  return rows.slice(h + 1).flatMap((r, i) => {
    const o: Row = { line: h + i + 2, name: '' }, w = o as unknown as Record<string, unknown>
    keys.forEach((k, j) => { const c = r[j]; if (!k || c == null || String(c).trim() === '') return; if (NUM.has(k)) { const n = num(c); if (!Number.isFinite(n) || n < 0) o.bad = `"${c}" no es un número válido`; else w[k] = n } else w[k] = String(c).trim() })
    return o.name ? [o] : []
  })
}
export function plan(rows: Row[], current: Product[], round: boolean) {
  const seen = new Set<string>(), update: Product[] = [], create: Product[] = [], issues: string[] = []
  const brands = [...new Set(current.map(p => p.brand).filter(Boolean))].sort((a, b) => b.length - a.length)
  const m = (n?: number) => n == null || n === 0 ? undefined : round ? Math.round(n / 100) * 100 : Math.round(n)
  for (const r of rows) {
    const key = slugify(r.name), at = `Fila ${r.line}, ${r.name}: `
    if (r.bad) { issues.push(at + r.bad); continue }
    if (seen.has(key)) { issues.push(at + 'está repetido, se usa la primera aparición'); continue }
    seen.add(key)
    if (r.stock != null && !Number.isInteger(r.stock)) { issues.push(at + 'el stock tiene que ser un número entero'); continue }
    const old = current.find(p => p.import_key === key || p.slug === key || (p.brand && slugify(title(p)) === key))
    const patch = Object.fromEntries(Object.entries({ price_retail: m(r.retail), price_wholesale: m(r.wholesale), price_advanced: m(r.advanced), offer_price: m(r.offer), stock: r.stock, ml: r.ml, concentration: r.concentration, gender: r.gender?.toLowerCase(), family: r.family, category: r.category && slugify(r.category) }).filter(([, v]) => v !== undefined))
    const brand = r.brand ?? brands.find(b => r.name.toLowerCase().startsWith(b.toLowerCase())) ?? 'Sin marca'
    const p: Product = old ? { ...old, ...patch } : { ...EMPTY, import_key: key, brand, name: r.name.toLowerCase().startsWith(brand.toLowerCase()) ? r.name.slice(brand.length).trim() || r.name : r.name, active: false, ...patch } as Product
    if (!old) p.slug = slugify(title(p))
    const e = priceError(p); if (e) { issues.push(at + e); continue }
    (old ? update : create).push(p)
  }
  return { update, create, issues }
}
export const EMPTY: Product = { slug: '', import_key: '', brand: '', name: '', category: 'arabes', gender: null, family: null, concentration: null, ml: null, description: null, notes_top: [], notes_heart: [], notes_base: [], intensity: null, longevity: null, occasions: [], price_retail: null, price_wholesale: null, price_advanced: null, offer_price: null, stock: null, active: true, featured: false, is_new: false, bestseller: false, images: [] }
export function priceError(p: Product): string | null {
  const { price_retail: r, price_wholesale: w, price_advanced: a, offer_price: o } = p
  if (r == null && (w != null || a != null || o != null)) return 'falta el precio minorista'
  if (w != null && w > r!) return 'el precio mayorista supera al minorista'
  if (a != null && a > (w ?? r!)) return 'el precio avanzado supera al mayorista'
  if (o != null && o >= r!) return 'la oferta tiene que ser menor al precio minorista'
  return null
}
