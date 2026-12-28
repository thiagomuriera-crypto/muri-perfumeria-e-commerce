import { EMPTY, applyChanges, creation, diff, duplicateOf, newSlug, productError, type Change } from './products.ts'
import { toCent } from './pricing.ts'
import type { Category, Product } from './types.ts'
import { money, priceText, slugify, title } from './util.ts'
export type Cell = string | number | boolean | Date | null | undefined
export interface Row { line: number; name: string; id?: string; brand?: string; category?: string; retail?: number; wholesale?: number; advanced?: number; offer?: number; stock?: number; ml?: number; concentration?: string; gender?: string; family?: string; bad?: string }
export type Key = Exclude<keyof Row, 'line' | 'bad'>
export const TARGETS: Record<Key, string> = { id: 'Identificador', name: 'Producto', brand: 'Marca', category: 'Categoría', retail: 'Precio minorista', wholesale: 'Precio mayorista (3+)', advanced: 'Precio desde 6', offer: 'Oferta', stock: 'Stock', ml: 'Mililitros', concentration: 'Concentración', gender: 'Género', family: 'Familia olfativa' }
const COLS: Record<string, Key> = { identificador: 'id', producto: 'name', nombre: 'name', perfume: 'name', marca: 'brand', categoria: 'category', 'precio-minorista': 'retail', minorista: 'retail', 'precio-mayorista': 'wholesale', mayorista: 'wholesale', 'precio-mayorista-3': 'wholesale', 'precio-mayorista-avanzado': 'advanced', 'mayorista-avanzado': 'advanced', 'precio-avanzado': 'advanced', 'precio-desde-6': 'advanced', 'precio-oferta': 'offer', oferta: 'offer', stock: 'stock', ml: 'ml', mililitros: 'ml', concentracion: 'concentration', genero: 'gender', 'familia-olfativa': 'family', familia: 'family' }
// Datos privados del negocio o de personas: esas columnas ni se muestran ni se pueden elegir.
const PRIVATE = /costo|compra|capital|invert|cambio|ganancia|margen|utilidad|rentab|inversion|usd|dolar|proveedor|cliente|telefono|celular|mail|direccion|dni|cuit/
const NUM = new Set<Key>(['retail', 'wholesale', 'advanced', 'offer', 'stock', 'ml'])
const slug = (c: Cell) => slugify(String(c ?? '')), blank = (c: Cell) => c == null || String(c).trim() === ''
const num = (c: Cell, k: Key) => { if (typeof c === 'number') return c; let s = String(c).replace(/[$\s]/g, ''); if (k === 'ml') s = s.replace(/ml$/i, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN }
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, ''), sep = (t.split('\n')[0].match(/;/g)?.length ?? 0) > (t.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',', out: string[][] = [[]]; let cur = '', q = false
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c } else if (c === '"') q = true; else if (c === sep) { out.at(-1)!.push(cur); cur = '' } else if (c === '\n') { out.at(-1)!.push(cur.replace(/\r$/, '')); cur = ''; out.push([]) } else cur += c }
  out.at(-1)!.push(cur.replace(/\r$/, '')); return out
}
export interface Column { i: number; head: string; key: Key | ''; locked: boolean; sample: string }
/** Encabezados de la hoja y a qué dato corresponde cada columna. El dueño puede corregirlo antes de ver los cambios. */
export function readHeader(rows: Cell[][]): { at: number; cols: Column[]; found: boolean } {
  const known = (c: Cell) => { const s = slug(c); return Object.hasOwn(COLS, s) ? COLS[s] : '' }
  let at = rows.findIndex(r => r.some(c => known(c) === 'name' || known(c) === 'id')); const found = at >= 0; if (!found) at = Math.max(0, rows.findIndex(r => r.filter(c => !blank(c)).length > 1))
  const used = new Set<string>(), width = Math.min(60, Math.max(0, ...rows.slice(at, at + 20).map(r => r.length)))
  const cols = Array.from({ length: width }, (_, i): Column => { const head = String(rows[at]?.[i] ?? '').trim(), locked = PRIVATE.test(slug(head)), k = locked ? '' : known(head), key = k && !used.has(k) ? k : ''; used.add(key); const s = locked ? null : rows.slice(at + 1).find(r => !blank(r[i]))?.[i]; return { i, head, key, locked, sample: s == null ? '' : String(s).slice(0, 40) } })
  return { at, cols: cols.filter(c => c.head || c.sample), found }
}
export function parseRows(rows: Cell[][], h: { at: number; cols: Column[] } = readHeader(rows)): Row[] {
  if (!h.cols.some(c => c.key === 'name' || c.key === 'id')) throw new Error('No encontramos la columna PRODUCTO (o NOMBRE) en el archivo.')
  const keys = h.cols.map(c => c.key).filter(Boolean); if (new Set(keys).size !== keys.length) throw new Error('Hay dos columnas asignadas al mismo dato.')
  if (rows.length - h.at > 3001) throw new Error('El archivo tiene más de 3.000 filas.')
  return rows.slice(h.at + 1).flatMap((r, i) => {
    const o: Row = { line: h.at + i + 2, name: '' }, w = o as unknown as Record<string, unknown>
    for (const { i: j, key: k, locked } of h.cols) { const c = r[j]; if (!k || locked || blank(c)) continue; if (NUM.has(k)) { const n = num(c, k); if (!Number.isFinite(n) || n < 0) o.bad ??= `"${String(c).slice(0, 30)}" no es un valor válido para ${TARGETS[k].toLowerCase()}`; else w[k] = n } else w[k] = String(c).trim().replace(/^'(?=[=+\-@])/, '').slice(0, 200) }
    if (!o.name && !o.id) { if (!Object.keys(o).some(k => !['line', 'name', 'bad'].includes(k) && w[k] !== 0) && !o.bad) return []; o.bad = 'falta el nombre del producto' }
    return [o]
  })
}
export interface Item { line: number; p: Product; change: Change; fields: { k: string; a: unknown; b: unknown }[] }
export const LABEL: Record<string, string> = { price_retail: 'Minorista', price_wholesale: 'Mayorista', price_advanced: 'Desde 6', offer_price: 'Oferta', stock: 'Stock', ml: 'Mililitros', concentration: 'Concentración', gender: 'Género', family: 'Familia', category: 'Categoría', offer_ok: 'Oferta confirmada' }
/** Compara la planilla con el catálogo sin tocar nada. Cada fila termina en un solo lugar: se aplica, ya está igual o se omite con su motivo. */
export function plan(rows: Row[], current: Product[], categories?: Category[], offersOk = false) {
  const update: Item[] = [], create: Item[] = [], issues: string[] = [], groups = new Map<string, Row[]>(), omitted: number[] = [], same: number[] = [], notes: string[] = []
  const skip = (g: Row[], why: string) => { omitted.push(...g.map(x => x.line)); issues.push(`${g.length > 1 ? 'Filas' : 'Fila'} ${g.map(x => x.line).join(' y ')}, ${g[0].name || g[0].id || 'sin nombre'}: ${why}`) }
  const brands = [...new Set(current.map(p => p.brand).filter(Boolean))].sort((a, b) => b.length - a.length), cats = categories?.map(c => c.slug)
  // El precio entra tal como está en la planilla, con sus centavos. Lo único que no existe en pesos es la fracción de centavo.
  const odd: string[] = [], cent = (n?: number) => { if (!n) return undefined; const c = toCent(n); if (Math.abs(c - n) > 1e-6) odd.push(`${n.toLocaleString('es-AR', { maximumFractionDigits: 6 })} pasa a ${money(c)}`); return c }
  const find = (r: Row) => r.id ? current.find(p => p.slug === r.id) : current.find(p => p.import_key === slugify(r.name)) ?? current.find(p => p.slug === slugify(r.name)) ?? current.find(p => slugify(title(p)) === slugify(r.name))
  for (const r of rows) { const k = r.name || r.id ? find(r)?.slug ?? slugify(r.id ?? r.name) : `#${r.line}`; groups.set(k, [...groups.get(k) ?? [], r]) }
  const added: Product[] = []
  for (const g of groups.values()) {
    const r = g[0]
    // Nunca se elige entre filas repetidas, aunque parezcan iguales: lo resuelve el dueño en la planilla.
    if (g.length > 1) { skip(g, `está repetido${g.some(x => JSON.stringify({ ...x, line: 0, name: '' }) !== JSON.stringify({ ...r, line: 0, name: '' })) ? ' con datos distintos' : ''}. Dejá una sola fila`); continue }
    if (r.bad) { skip(g, r.bad); continue }
    const old = find(r); if (r.id && !old) { skip(g, 'el identificador no existe en el catálogo'); continue }
    const cat = r.category && (categories?.find(c => [c.slug, slugify(c.name)].includes(slugify(r.category!)))?.slug ?? (categories ? '?' : slugify(r.category)))
    const patch = Object.fromEntries(Object.entries({ price_retail: cent(r.retail), price_wholesale: cent(r.wholesale), price_advanced: cent(r.advanced), offer_price: cent(r.offer), offer_ok: r.offer ? offersOk : undefined, stock: r.stock, ml: r.ml, concentration: r.concentration, gender: r.gender?.toLowerCase(), family: r.family, category: cat }).filter(([, v]) => v !== undefined))
    const brand = r.brand ?? brands.find(b => r.name.toLowerCase().startsWith(b.toLowerCase() + ' ')) ?? 'Sin marca'
    const p: Product = old ? { ...old, ...patch } : { ...EMPTY, category: cats?.[0] ?? EMPTY.category, import_key: slugify(r.name).slice(0, 160), brand, name: r.name.toLowerCase().startsWith(brand.toLowerCase() + ' ') ? r.name.slice(brand.length).trim() : r.name, ...patch }
    // Falta confirmar ofertas: se avisa aparte, no como error de cada fila.
    const e = productError(r.offer ? { ...p, offer_ok: true } : p, cats); if (e) { skip(g, e); continue }
    const who = `Fila ${r.line}, ${title(p)}: `; if ([r.retail, r.wholesale, r.advanced, r.offer].includes(0)) notes.push(who + 'un precio en 0 no se usa y queda el que está cargado.')
    for (const [k, l] of [['price_retail', 'minorista'], ['price_wholesale', 'mayorista'], ['price_advanced', 'desde 6']] as const) { const a = old?.[k], b = p[k]; if (a && b && Math.abs(b - a) / a > .3) notes.push(`${who}el precio ${l} ${b > a ? 'sube' : 'baja'} ${Math.round(Math.abs(b - a) / a * 100)} %. Revisá que sea el precio de venta.`) }
    if (!old) { const all = [...current, ...added], dup = duplicateOf(p, all); if (dup) { skip(g, `ya existe como ${title(dup)}. Usá el mismo nombre o su identificador`); continue } p.slug = newSlug(p, all); if (p.slug.length < 2) { skip(g, 'no se pudo crear el identificador'); continue } added.push(p); create.push({ line: r.line, p, change: creation(p), fields: Object.entries(patch).map(([k, b]) => ({ k, a: null, b })) }); continue }
    const change = diff(old, p); if (!change) { same.push(r.line); continue }
    update.push({ line: r.line, p, change, fields: Object.keys(change.set).map(k => ({ k, a: change.was[k as 'ml'], b: change.set[k as 'ml'] })) })
  }
  if (odd.length) notes.unshift(`${odd.length === 1 ? 'Un precio tiene' : `${odd.length} precios tienen`} fracciones de centavo y se ${odd.length === 1 ? 'lleva' : 'llevan'} al centavo más cercano (${odd[0]}).`)
  return { update, create, issues, notes, omitted: omitted.sort((a, b) => a - b), unchanged: same.length, offers: rows.some(r => r.offer) }
}

// ───────── Exportar y recuperar ─────────
/** Una celda que empieza con = + - @ se ejecutaría como fórmula al abrirla en Excel: se neutraliza. */
const cell = (v: unknown) => { let s = v == null ? '' : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export const toCsv = (l: Product[]) => '\uFEFF' + [['Identificador', 'Producto', 'Marca', 'Categoría', 'Precio minorista', 'Precio mayorista', 'Precio desde 6', 'Oferta', 'Stock', 'ML', 'Concentración', 'Género', 'Familia olfativa'], ...l.map(p => [p.slug, title(p), p.brand, p.category, ...[p.price_retail, p.price_wholesale, p.price_advanced, p.offer_price].map(priceText), p.stock, p.ml, p.concentration, p.gender, p.family])].map(r => r.map(cell).join(';')).join('\r\n')
/** Planillas para completar: tienen solo lo necesario para que el importador reconozca cada perfume. Vacías no cambian nada. */
const sheet = (l: Product[], heads: string[]) => '\uFEFF' + [['Identificador', 'Producto', ...heads], ...l.map(p => [p.slug, title(p), ...heads.map(() => '')])].map(r => r.map(cell).join(';')).join('\r\n')
export const stockSheet = (l: Product[]) => sheet(l, ['Stock'])
export const priceSheet = (l: Product[]) => sheet(l.filter(p => p.price_retail == null), ['Precio minorista', 'Precio mayorista'])
export const toBackup = (l: Product[], date: string) => JSON.stringify({ app: 'muri', tipo: 'productos', version: 1, fecha: date, productos: l.map(p => { const c = creation(p); return { slug: p.slug, import_key: p.import_key, ...c.set } }) }, null, 1)
/** Cambios necesarios para volver al respaldo. No borra lo creado después, y el stock solo vuelve si se pide. */
export function fromBackup(text: string, current: Product[], categories: Category[], stock: boolean): Change[] {
  let raw: { app?: string; tipo?: string; version?: number; productos?: unknown }; try { raw = JSON.parse(text) } catch { throw new Error('Ese archivo no es un respaldo de MURI.') }
  if (raw?.app !== 'muri' || raw.tipo !== 'productos' || raw.version !== 1 || !Array.isArray(raw.productos) || raw.productos.length > 1000) throw new Error('Ese archivo no es un respaldo de MURI.')
  const out = (raw.productos as Product[]).flatMap(b => {
    if (!b || typeof b !== 'object' || typeof b.slug !== 'string' || !/^[a-z0-9-]{2,120}$/.test(b.slug)) throw new Error('El respaldo está dañado.')
    const old = current.find(p => p.slug === b.slug), c = old ? diff(old, { ...old, ...creation({ ...EMPTY, ...b }).set, ...(stock ? {} : { stock: old.stock }) }) : creation({ ...EMPTY, ...b, ...(stock ? {} : { stock: null }) }); return c ? [c] : []
  })
  try { applyChanges(current, out, categories.map(c => c.slug), () => false) } catch (e) { throw new Error(e instanceof TypeError ? 'El respaldo está dañado.' : (e as Error).message) }
  return out
}
