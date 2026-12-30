// Copia de la preparación: un .zip con los datos comerciales, las fotos y un manifiesto con la huella de cada archivo.
// Lleva solo lo de la lista de abajo. Nunca pedidos, clientes, testimonios, costos, claves ni el número de WhatsApp.
import { CONTENT } from '../data/contenido.ts'
import { contentError } from './content.ts'
import { EMPTY, FIELDS, creation, diff, duplicateOf, gaps, imageOk, productError, type Change } from './products.ts'
import type { Category, Content, Product } from './types.ts'
import { title } from './util.ts'
export type Data = { products: Product[]; categories: Category[]; content: Content }
type Obj = Record<string, unknown>
type Bytes = Uint8Array<ArrayBuffer>
export const SECTIONS = { settings: 'Envíos, retiro, enlaces y textos de contacto', banners: 'Banners', home: 'Textos y fotos de la página principal', stats: 'Datos destacados', faqs: 'Preguntas frecuentes' } as const
export type Section = keyof typeof SECTIONS
const EXTRA: Partial<Record<Section, string[]>> = { settings: ['advanced_on'] }, OUT = new Set(['whatsapp'])
const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }, DAMAGED = 'La copia está dañada o incompleta. Probá con otra.'

// ───────── Zip sin comprimir: las fotos ya vienen comprimidas ─────────
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n })
const crc = (b: Uint8Array) => { let c = -1; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0 }
const enc = (s: string) => new TextEncoder().encode(s) as Bytes, dec = (b: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(b)
export function zip(files: [string, Bytes][]): Blob {
  const parts: Bytes[] = [], dir: Bytes[] = []; let at = 0
  const head = (sig: number, n: number, f: [number, number, number][]) => { const b = new Uint8Array(n), v = new DataView(b.buffer); v.setUint32(0, sig, true); for (const [o, x, w] of f) w === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); return b }
  for (const [name, data] of files) {
    const n = enc(name), c = crc(data), l = data.length
    parts.push(head(0x04034b50, 30, [[4, 20, 2], [6, 0x800, 2], [12, 0x21, 2], [14, c, 4], [18, l, 4], [22, l, 4], [26, n.length, 2]]), n, data)
    dir.push(head(0x02014b50, 46, [[4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, 0x21, 2], [16, c, 4], [20, l, 4], [24, l, 4], [28, n.length, 2], [42, at, 4]]), n); at += 30 + n.length + l
  }
  const size = dir.reduce((s, b) => s + b.length, 0)
  return new Blob([...parts, ...dir, head(0x06054b50, 22, [[8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, at, 4]])], { type: 'application/zip' })
}
/** Lee solo lo que escribe `zip`: nombres previstos, sin comprimir y con el control de cada archivo. */
export function unzip(b: Bytes): Map<string, Bytes> {
  const v = new DataView(b.buffer, b.byteOffset, b.length), out = new Map<string, Bytes>(), end = b.length - 22, bad = (): never => { throw new Error(DAMAGED) }
  if (end < 0 || v.getUint32(end, true) !== 0x06054b50) bad()
  const n = v.getUint16(end + 10, true); let p = v.getUint32(end + 16, true); if (n > 2000) bad()
  for (let i = 0; i < n; i++) {
    if (p + 46 > end || v.getUint32(p, true) !== 0x02014b50) bad()
    const size = v.getUint32(p + 24, true), len = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true); let name = ''; try { name = dec(b.subarray(p + 46, p + 46 + len)) } catch { bad() }
    if (v.getUint16(p + 10, true)) throw new Error('Ese .zip se volvió a comprimir. Usá la copia tal como se guardó, sin abrirla ni rearmarla.')
    if (!/^(muri\.json|LEEME\.txt|fotos\/[a-z0-9-]+\.(webp|jpg|png))$/.test(name) || out.has(name) || at + 30 > b.length || v.getUint32(at, true) !== 0x04034b50) bad()
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); if (from + size > b.length) bad()
    const data = b.subarray(from, from + size); if (name === 'muri.json' && crc(data) !== v.getUint32(p + 16, true)) bad()
    out.set(name, data); p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
  }
  return out
}

// ───────── Qué se lleva ─────────
export const sha = async (b: Bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('')
const pickKeys = (o: Obj, k: Section) => { const base = CONTENT[k] as unknown as Obj; return Object.fromEntries([...Object.keys(base), ...EXTRA[k] ?? []].filter(x => x in o && !OUT.has(x)).map(x => [x, o[x]])) }
/** Lista cerrada: un dato nuevo no viaja hasta que se lo agregue acá. */
export const portable = (d: Data) => ({
  categorias: d.categories.map(c => ({ slug: c.slug, name: c.name, position: c.position })),
  productos: d.products.map(p => ({ slug: p.slug, import_key: p.import_key, ...creation(p).set })),
  contenido: Object.fromEntries((Object.keys(SECTIONS) as Section[]).map(k => [k, Array.isArray(CONTENT[k]) ? d.content[k] : pickKeys(d.content[k] as unknown as Obj, k)]))
})
type Portable = ReturnType<typeof portable>
/** Cambia cuando cambia algo de lo que se lleva: así se sabe si la última copia quedó vieja. */
export const mark = (d: Data) => sha(enc(JSON.stringify(portable(d))))

const stored = (u: string) => /^(data:|https:)/.test(u) && imageOk(u)
const each = (v: unknown, f: (s: string) => string): unknown => typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map(x => each(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, each(x, f)])) : v
const ref = (s: string) => /^foto:[0-9a-f]{64}$/.test(s)
export type Photo = { bytes: Bytes; type: string }
const sniff = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0x52 && b[8] === 0x57 && b[9] === 0x45 ? 'image/webp' : ''
async function bytesOf(u: string): Promise<Bytes> {
  if (u.startsWith('data:')) return Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0))
  const r = await fetch(u); if (!r.ok) throw new Error('No pudimos leer una de las fotos guardadas. Probá de nuevo.'); return new Uint8Array(await r.arrayBuffer())
}
/** Las fotos se nombran por su huella: dos iguales son una sola, y se sabe si ya están sin volver a subirlas. */
async function index(x: Portable) {
  const urls = new Set<string>(); each(x, s => (stored(s) && urls.add(s), s)); const by = new Map<string, string>()
  for (const u of urls) by.set(u, /\/([0-9a-f]{64})\.\w+$/.exec(u)?.[1] ?? await sha(await bytesOf(u)))
  return by
}
export type Photos = Record<string, { archivo: string; bytes: number }>
export async function pack(d: Data, now = new Date()): Promise<{ blob: Blob; photos: number; products: number }> {
  const x = portable(d), by = await index(x), names = new Map<string, string>(), files: [string, Bytes][] = [], fotos: Photos = {}, used = new Set<string>()
  const put = async (u: string, base: string) => {
    const h = by.get(u)!; if (names.has(h)) return; const b = await bytesOf(u), type = sniff(b); if (!type) throw new Error('Hay una foto guardada que no se puede leer. Volvé a cargarla.')
    let name = `fotos/${base}.${EXT[type]}`; for (let i = 2; used.has(name.replace(/\.\w+$/, '')); i++) name = `fotos/${base}-v${i}.${EXT[type]}`
    used.add(name.replace(/\.\w+$/, '')); names.set(h, name); files.push([name, b]); fotos[h] = { archivo: name, bytes: b.length }
  }
  // Con estos nombres, las fotos también se pueden cargar sueltas desde Fotos.
  for (const p of x.productos) for (const [i, u] of p.images!.entries()) if (stored(u)) await put(u, i ? `${p.slug}-${i + 1}` : p.slug!)
  for (const u of by.keys()) await put(u, 'pagina')
  const body = each(x, s => by.has(s) ? 'foto:' + by.get(s) : s) as Portable
  const json = JSON.stringify({ app: 'muri', tipo: 'copia', version: 2, fecha: now.toISOString(), ...body, fotos }, null, 1)
  const readme = `Copia de la preparación de MURI, ${now.toLocaleString('es-AR')}.\r\n\r\nTiene ${x.productos.length} perfumes y ${files.length} fotos. No tiene pedidos, clientes, testimonios, costos, claves ni el número de WhatsApp.\r\n\r\nPara recuperarla: panel, Copia, "Abrir una copia". Elegí este .zip tal como está, sin descomprimirlo ni rearmarlo.\r\nNo la subas a GitHub: el repositorio es público.\r\nGuardá aparte las fotos originales: estas son versiones achicadas para la web.\r\n`
  return { blob: zip([['LEEME.txt', enc(readme)], ['muri.json', enc(json)], ...files]), photos: files.length, products: x.productos.length }
}

// ───────── Leer y comparar ─────────
export interface Opened extends Portable { fecha: string; photos: Map<string, Photo>; /** Fotos que no llegaron enteras: el resto igual se puede recuperar. */ lost: string[] }
const like = (a: unknown, b: unknown): boolean => Array.isArray(a) ? Array.isArray(b) : typeof a === typeof b
/** Misma forma que el contenido de la web. Un archivo armado a mano no puede romper la tienda. */
function shape(k: Section, v: unknown): boolean {
  const base = CONTENT[k] as unknown, text = (o: unknown): boolean => typeof o === 'string' || typeof o === 'boolean' || Array.isArray(o) && o.every(text) || !!o && typeof o === 'object' && Object.values(o).every(text)
  if (Array.isArray(base)) return Array.isArray(v) && v.length <= 60 && v.every(x => !!x && typeof x === 'object' && !Array.isArray(x) && text(x) && ['title', 'text', 'image', 'image_mobile', 'q', 'a', 'value', 'label'].every(f => !(f in (base[0] ?? {})) || typeof (x as Obj)[f] === 'string') && (k !== 'banners' || Array.isArray((x as Obj).buttons) && ((x as Obj).more === undefined || Array.isArray((x as Obj).more) && ((x as Obj).more as Obj[]).every(m => typeof m?.image === 'string' && typeof m.image_mobile === 'string'))))
  return !!v && typeof v === 'object' && !Array.isArray(v) && text(v) && Object.entries(v).every(([f, x]) => !(f in (base as Obj)) || like((base as Obj)[f], x))
}
const TEXT = new Set(['brand', 'name', 'category']), LIST = new Set(['notes_top', 'notes_heart', 'notes_base', 'occasions', 'images']), FLAG = new Set(['offer_ok', 'active', 'featured', 'is_new', 'bestseller', 'photo_real', 'photo_ai']), NUM = new Set(['ml', 'price_retail', 'price_wholesale', 'price_advanced', 'offer_price', 'stock'])
const fieldOk = (k: string, v: unknown) => TEXT.has(k) ? typeof v === 'string' : LIST.has(k) ? Array.isArray(v) && v.every(x => typeof x === 'string') : FLAG.has(k) ? typeof v === 'boolean' : v === null || typeof v === (NUM.has(k) ? 'number' : 'string')
export async function open(b: Bytes): Promise<Opened> {
  const zipped = b[0] === 0x50 && b[1] === 0x4b, files = zipped ? unzip(b) : null; let raw: Obj
  try { raw = JSON.parse(dec(files ? files.get('muri.json') ?? enc('') : b)) } catch { throw new Error(zipped ? DAMAGED : 'Ese archivo no es una copia de MURI.') }
  if (raw?.app !== 'muri' || !(zipped ? raw.tipo === 'copia' && raw.version === 2 : ['productos', 'copia'].includes(raw.tipo as string))) throw new Error('Ese archivo no es una copia de MURI.')
  const list = raw.productos as Obj[], cats = (raw.categorias ?? []) as Category[], cont = (raw.contenido ?? {}) as Obj, bad = () => new Error(DAMAGED)
  if (!Array.isArray(list) || list.length > 1000 || !Array.isArray(cats) || cats.length > 60 || typeof cont !== 'object') throw bad()
  if (cats.some(c => !c || !/^[a-z0-9-]{2,120}$/.test(c.slug) || typeof c.name !== 'string' || c.name.trim().length < 2 || c.name.length > 60)) throw bad()
  const photos = new Map<string, Photo>(), lost: string[] = []
  for (const [h, f] of Object.entries((raw.fotos ?? {}) as Photos)) { const x = files?.get(f?.archivo), type = x && sniff(x); if (!x || !type || await sha(x) !== h) lost.push(String(f?.archivo ?? h).replace('fotos/', '')); else photos.set(h, { bytes: x, type }) }
  // Los respaldos anteriores traían las fotos adentro del texto.
  const inside = new Map<string, string>(), found = new Set<string>(); each(raw, s => (/^data:/.test(s) && imageOk(s) && found.add(s), s))
  for (const u of found) { const x = await bytesOf(u), type = sniff(x), h = await sha(x); if (type) { photos.set(h, { bytes: x, type }); inside.set(u, 'foto:' + h) } }
  const keep = (s: string) => ref(s) ? photos.has(s.slice(5)) : /^img\//.test(s) && imageOk(s)
  const productos = list.map(p => {
    if (!p || typeof p !== 'object' || typeof p.slug !== 'string' || !/^[a-z0-9-]{2,120}$/.test(p.slug)) throw bad()
    const o = Object.fromEntries(FIELDS.map(k => [k, p[k] ?? (EMPTY as unknown as Obj)[k]])); if (FIELDS.some(k => !fieldOk(k, o[k]))) throw bad()
    o.images = (o.images as string[]).map(u => inside.get(u) ?? u).filter(keep); if (!(o.images as string[]).length) o.photo_real = o.photo_ai = false
    return { slug: p.slug, import_key: typeof p.import_key === 'string' ? p.import_key.slice(0, 160) : p.slug, ...o }
  }) as unknown as Portable['productos']
  if (new Set(productos.map(p => p.slug)).size !== productos.length) throw bad()
  const contenido = {} as Portable['contenido']
  for (const k of Object.keys(SECTIONS) as Section[]) { if (!(k in cont)) continue; const v = each(cont[k], s => { const u = inside.get(s) ?? s; return ref(u) && !keep(u) ? '' : u }); if (!shape(k, v)) throw bad(); contenido[k] = (Array.isArray(v) ? v : pickKeys(v as Obj, k)) as never }
  return { fecha: typeof raw.fecha === 'string' ? raw.fecha : '', categorias: cats.map(c => ({ slug: c.slug, name: c.name, position: Number(c.position) || 0 })), productos, contenido, photos, lost }
}

export interface Item { p: Product; isNew: boolean; fields: { k: string; a: unknown; b: unknown; fill: boolean }[]; bad: string; hidden: boolean }
export interface Plan { items: Item[]; same: number; kept: number; cats: Category[]; sections: { k: Section; fresh: boolean }[] }
const none = (v: unknown) => v == null || v === '' || Array.isArray(v) && !v.length
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** Lo que hay hoy, con las fotos nombradas por su huella, para comparar sin importar dónde están guardadas. */
export async function current(d: Data) { const by = await index(portable(d)); return { by, data: { ...d, products: each(d.products, s => by.has(s) ? 'foto:' + by.get(s) : s) as Product[], content: each(d.content, s => by.has(s) ? 'foto:' + by.get(s) : s) as Content } } }
export type Current = Awaited<ReturnType<typeof current>>
/** `replace` apagado: solo completa lo vacío. Nunca borra un dato que la copia no tiene. El stock ya cargado se pisa solo si se pide. */
export function compare(o: Opened, { data }: Current, replace: boolean, stock: boolean): Plan {
  const items: Item[] = [], cats = o.categorias.filter(c => !data.categories.some(x => x.slug === c.slug)), slugs = [...data.categories, ...cats].map(c => c.slug); let same = 0, kept = 0
  for (const src of o.productos) {
    const b = { ...EMPTY, ...src } as Product, old = data.products.find(p => p.slug === b.slug) ?? data.products.find(p => p.import_key === b.import_key)
    if (!old) { const dup = duplicateOf(b, data.products), hidden = b.active && gaps(b).length > 0, p = { ...b, active: b.active && !hidden }, e = dup ? `ya existe como ${title(dup)}` : productError(imgs(p), slugs) ?? ''; items.push({ p, isNew: true, fields: [], bad: e, hidden }); continue }
    const set: Obj = {}, now = old as unknown as Obj, src2 = b as unknown as Obj, fields: Item['fields'] = []
    for (const k of FIELDS) {
      const link = k === 'photo_real' || k === 'photo_ai' || k === 'photo_alt' ? 'images' : k === 'offer_ok' ? 'offer_price' : null, a = now[k] ?? (FLAG.has(k) ? false : null), v = src2[k]
      if (link) { if (link in set || replace && !none(src2[link]) && !eq(a, v) && !none(v)) set[k] = v; continue } // siguen a la foto o a la oferta que describen
      if (eq(a, v)) continue; if (none(v)) { kept++; continue }
      const fill = none(a); if (!fill && (!replace || k === 'stock' && !stock)) continue
      set[k] = v
    }
    // Lo que estaba sin publicar no se publica solo si le falta el precio o el stock.
    let p = { ...old, ...set } as Product; const hidden = !!set.active && gaps(p).length > 0; if (hidden) { delete set.active; p = { ...p, active: false } } for (const k of FIELDS) if (k in set && !eq(now[k] ?? (FLAG.has(k) ? false : null), set[k])) fields.push({ k, a: now[k], b: set[k], fill: none(now[k]) })
    if (!fields.length) { same++; continue }
    items.push({ p, isNew: false, fields, bad: productError(imgs(p), slugs) ?? '', hidden })
  }
  const sections = (Object.keys(o.contenido) as Section[]).filter(k => !eq(merge(k, o, data.content), data.content[k])).map(k => ({ k, fresh: eq(strip(k, data.content[k]), strip(k, CONTENT[k])) }))
  return { items, same, kept, cats, sections }
}
const imgs = (p: Product) => ({ ...p, images: p.images.map(u => ref(u) ? 'img/x.webp' : u) })
const strip = (k: Section, v: unknown) => Array.isArray(v) ? v : pickKeys(v as Obj, k)
const merge = (k: Section, o: Opened, now: Content) => Array.isArray(CONTENT[k]) ? o.contenido[k] : { ...now[k] as unknown as Obj, ...o.contenido[k] as Obj }

export interface Target { load(admin?: boolean): Promise<Data>; uploadExact(b: Blob, hash: string): Promise<{ url: string; fresh: boolean }>; discard(urls: string[]): Promise<void>; saveCategories(l: Category[], removed: string[]): Promise<void>; saveProducts(c: Change[]): Promise<void>; saveContent<K extends keyof Content>(k: K, v: Content[K]): Promise<void> }
export interface Done { changes: Change[]; content: { k: Section; was: unknown; now: unknown }[] }
/** Aplica lo elegido. Si algo falla antes de guardar los perfumes, no queda nada; si se corta después, repetirlo continúa donde quedó. */
export async function restore(api: Target, o: Opened, cur: Current, plan: Plan, items: Item[], sections: Section[], step: (t: string) => void = () => { }): Promise<Done> {
  const url = new Map([...cur.by].map(([u, h]) => ['foto:' + h, u])), fresh: string[] = [], use = (v: unknown) => each(v, s => url.get(s) ?? s), content = sections.map(k => ({ k, now: merge(k, o, cur.data.content) }))
  const need = new Set<string>(); each([items.map(i => i.p.images), content.map(c => c.now)], s => (ref(s) && !url.has(s) && need.add(s), s)); let changes: Change[] = []
  try {
    let n = 0; for (const f of need) { step(`Fotos: ${++n} de ${need.size}…`); const x = o.photos.get(f.slice(5))!, r = await api.uploadExact(new Blob([x.bytes], { type: x.type }), f.slice(5)); url.set(f, r.url); if (r.fresh) fresh.push(r.url) }
    const done = content.map(c => ({ ...c, now: use(c.now) })); for (const c of done) { const e = contentError(c.k, c.now as Content[Section]); if (e) throw new Error(e) }
    step('Guardando…'); const real = (await api.load(true)); changes = items.flatMap(({ p, isNew }) => { const x = use(p) as Product; if (isNew) return [creation(x)]; const was = use(cur.data.products.find(y => y.slug === p.slug)) as Product; return diff(was, x) ?? [] })
    if (plan.cats.some(c => items.some(i => i.p.category === c.slug))) await api.saveCategories([...real.categories, ...plan.cats.map((c, i) => ({ ...c, position: real.categories.length + i + 1 }))], [])
    if (changes.length) await api.saveProducts(changes)
    const out: Done = { changes, content: [] }
    for (const c of done) { await api.saveContent(c.k, c.now as Content[Section]); out.content.push({ k: c.k, was: real.content[c.k], now: c.now }) }
    return out
  } catch (e) { const used = JSON.stringify(await api.load(true).catch(() => fresh)); await api.discard(fresh.filter(u => !used.includes(u))).catch(() => { }); throw e }
}
