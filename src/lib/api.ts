import catalog from '../data/catalogo.json'
import { CONTENT } from '../data/contenido.ts'
import { cents, hasAdvanced, totals, unitPrice } from './pricing.ts'
import { infoErrors } from './checkout.ts'
import { contentError } from './content.ts'
import { forget, stampSaved } from './local.ts'
import { applyChanges, type Change } from './products.ts'
import type { Category, Content, Line, Order, OrderInfo, OrderQuery, OrderResult, OrderStats, OrderStatus, Product } from './types.ts'
import { norm, shrink, slugify, title } from './util.ts'

export interface Api {
  load(admin?: boolean): Promise<{ products: Product[]; categories: Category[]; content: Content }>
  createOrder(lines: Line[], key: string, expected: number, info: OrderInfo): Promise<OrderResult>
  session(): Promise<boolean>; login(email: string, password: string): Promise<void>; logout(): Promise<void>
  /** Alta, edición, importación y baja: se aplica todo o nada. */ saveProducts(changes: Change[]): Promise<void>
  saveCategories(list: Category[], removed: string[]): Promise<void>
  saveContent<K extends keyof Content>(key: K, value: Content[K]): Promise<void>
  /** Una página del historial, de nuevo a viejo; `total` cuenta todo lo que coincide. */ orders(q: OrderQuery): Promise<{ total: number; rows: Order[] }>; orderStats(): Promise<OrderStats>; /** `from`: el estado que se veía; si otro ya lo cambió, no se pisa. */ setStatus(id: string, from: OrderStatus, s: OrderStatus): Promise<void>
  /** `min`: tamaño mínimo que se exige a una foto de producto. */ upload(f: File, min?: number): Promise<string>; /** Una foto que viene de una copia: entra tal cual, con su huella como nombre. Si ya estaba, no se sube de nuevo. */ uploadExact(b: Blob, hash: string): Promise<{ url: string; fresh: boolean }>; /** Borra archivos recién subidos que no se llegaron a usar. */ discard(urls: string[]): Promise<void>
}
const env = import.meta.env
export const IS_DEMO = !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY
/** Sitio de prueba con base propia. Cualquier valor que no sea "produccion" cuenta como prueba: ante la duda, no se abre WhatsApp. */
export const IS_STAGING = !IS_DEMO && env.VITE_MURI_ETAPA !== 'produccion'
export const IS_TEST = IS_DEMO || IS_STAGING
export const IS_PREVIEW = env.MODE === 'preview'
const CATS: Category[] = [{ slug: 'arabes', name: 'Perfumes árabes', position: 1 }, { slug: 'disenador', name: 'Perfumes de diseñador', position: 2 }]
const clone = <T,>(x: T): T => structuredClone(x)

const checkCats = (l: Category[]) => { const n = l.map(c => slugify(c.name)); if (!l.length || l.some(c => c.name.trim().length < 2 || c.name.length > 60) || new Set(n).size !== n.length) throw new Error('Cada categoría necesita un nombre distinto, de 2 a 60 letras.') }
const checkContent = <K extends keyof Content>(k: K, v: Content[K]) => { const e = contentError(k, v); if (e) throw new Error(e) }

const dataUrl = (b: Blob) => new Promise<string>(ok => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b) })
/** Las fotos de una copia ya pasaron por `shrink`: si no se abren o son enormes, no salieron de acá. */
async function webImage(b: Blob) { const m = await createImageBitmap(b).catch(() => { throw new Error('Una de las fotos de la copia no se puede abrir. No se guardó nada.') }), big = Math.max(m.width, m.height); m.close(); if (big > 2400) throw new Error('Una de las fotos no salió de una copia de MURI. No se guardó nada.') }

// ───────── Modo demostración: todo vive en este navegador ─────────
function demoApi(): Api {
  const KEY = 'muri-demo-3'
  type DB = { products: Product[]; categories: Category[]; content: Content; orders: Order[]; keys: Record<string, number> }
  // El número de prueba llega al compilar la vista previa privada (.env.preview.local). No está en el repositorio.
  const start: Content = { ...CONTENT, settings: { ...CONTENT.settings, whatsapp: env.VITE_DEMO_WHATSAPP ?? '' } }
  const fresh = (): DB => ({ categories: CATS, content: start, orders: [], keys: {}, products: catalog as Product[] })
  let db = clone(fresh()), last = ''
  // Cada operación parte de lo último guardado: otra pestaña (el panel) pudo cambiarlo.
  const sync = () => { try { const v = localStorage.getItem(KEY); if (v && v !== last) { const x: DB = JSON.parse(v); x.content.home = { ...CONTENT.home, ...x.content.home }; x.content.settings = { ...start.settings, ...x.content.settings }; x.content.banners = (x.content.banners ?? CONTENT.banners).map(b => ({ more: CONTENT.banners.find(d => d.image === b.image)?.more, ...b })); db = x; last = v } } catch { /* se sigue con lo que hay en memoria */ } }
  const commit = () => { const v = JSON.stringify(db); try { localStorage.setItem(KEY, v); last = v } catch (e) { if ((e as Error).name === 'QuotaExceededError') { if (last) db = JSON.parse(last); throw new Error('SIN_ESPACIO') } /* sin almacenamiento: dura hasta recargar */ } }
  const ops: Api = {
    async load(admin) { return clone({ products: admin ? db.products : db.products.filter(p => p.active), categories: db.categories, content: db.content }) },
    async createOrder(lines, key, expected, info) {
      if (Object.keys(infoErrors(info)).length) throw new Error('DATOS_INCOMPLETOS')
      let o = db.orders.find(x => x.number === db.keys[key])
      if (!o) {
        const full = lines.map(l => { const product = db.products.find(p => p.slug === l.slug && p.active && p.price_retail != null); if (!product) throw new Error('PRODUCTO_NO_DISPONIBLE'); return { product, qty: l.qty } })
        const bad = full.filter(l => l.product.stock != null && l.product.stock < l.qty); if (bad.length) throw new Error('SIN_STOCK: ' + bad.map(l => `${title(l.product)} (quedan ${l.product.stock})`).join(', '))
        const t = totals(full, hasAdvanced(db.content.settings.advanced_on, db.products)); if (t.total !== expected) throw new Error('PRECIO_CAMBIO')
        o = { id: crypto.randomUUID(), number: db.orders.length + 1, status: 'pendiente', customer_name: info.name, delivery: info.delivery, place: info.place || null, province: info.province || null, zip: info.zip || null, ship_to: info.ship_to || null, tier: t.tier, units: t.units, retail_total: t.retail, total: t.total, savings: t.savings, created_at: new Date().toISOString(), confirmed_at: null,
          items: full.map(l => ({ slug: l.product.slug, title: title(l.product), qty: l.qty, retail_price: l.product.price_retail!, unit_price: unitPrice(l.product, t.tier)! })) }
        db.orders.push(o); db.keys[key] = o.number; commit()
      }
      return clone(o)
    },
    async session() { return true }, async login() {}, async logout() {},
    async saveProducts(changes) { db.products = applyChanges(db.products, clone(changes), db.categories.map(c => c.slug), slug => db.orders.some(o => o.items.some(i => i.slug === slug))); commit(); stampSaved() },
    async saveCategories(list, removed) { checkCats(list); if (db.products.some(p => removed.includes(p.category))) throw new Error('Esa categoría todavía tiene perfumes.'); db.categories = clone(list); commit(); stampSaved() },
    async saveContent(key, value) { checkContent(key, value); db.content[key] = clone(value); commit(); stampSaved() },
    async orders({ status, q = '', before, limit = 50 }) {
      const w = norm(q).trim().replace(/\s+/g, ' '), l = db.orders.filter(o => (!status || o.status === status) && (!w || String(o.number) === w || norm(`${o.customer_name} ${o.place ?? ''} ${o.province ?? ''}`).includes(w) || o.items.some(i => norm(i.title).includes(w)))).sort((a, b) => b.number - a.number)
      return clone({ total: l.length, rows: l.filter(o => !before || o.number < before).slice(0, limit) })
    },
    async orderStats() { const ok = db.orders.filter(o => o.status === 'confirmado'); return { all: db.orders.length, pending: db.orders.filter(o => o.status === 'pendiente').length, confirmed: ok.length, sold: ok.reduce((s, o) => s + cents(o.total), 0) / 100 } },
    async setStatus(id, from, s) {
      const o = db.orders.find(x => x.id === id); if (!o) throw new Error('PEDIDO_INEXISTENTE'); if (o.status === s) return; if (o.status !== from) throw new Error('PEDIDO_CAMBIO')
      const find = (i: { slug?: string }) => db.products.find(p => p.slug === i.slug)
      if (s === 'confirmado') {
        const bad = o.items.filter(i => { const p = find(i); return !p || p.stock != null && p.stock < i.qty })
        if (bad.length) throw new Error('SIN_STOCK: ' + bad.map(i => { const p = find(i); return `${i.title} (${!p ? 'eliminado del catálogo' : `stock ${p.stock}, pedido ${i.qty}`})` }).join(', '))
        // Sin stock cargado no se lleva la cuenta: se anota cuánto se descontó para devolver solo eso.
        o.items.forEach(i => { const p = find(i)!; i.taken = p.stock == null ? 0 : i.qty; if (p.stock != null) p.stock -= i.qty })
      } else if (o.status === 'confirmado') o.items.forEach(i => { const p = find(i); if (p?.stock != null) p.stock = Math.min(p.stock + (i.taken ?? i.qty), 99999) })
      o.events = [...o.events ?? [], { from: o.status, to: s, at: new Date().toISOString() }]; o.status = s; o.confirmed_at = s === 'confirmado' ? new Date().toISOString() : null; commit()
    },
    async discard() { }, async uploadExact(b) { await webImage(b); return { url: await dataUrl(b), fresh: false } }, async upload(f, min) { return dataUrl(await shrink(f, 700, min)) }
  }
  return Object.fromEntries(Object.entries(ops).map(([k, f]) => [k, async (...a: unknown[]) => { sync(); return (f as (...a: unknown[]) => unknown)(...a) }])) as unknown as Api
}

// ───────── Supabase: la base valida todo ─────────
async function supabaseApi(): Promise<Api> {
  const { createClient } = await import('@supabase/supabase-js')
  const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
  const ok = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data }
  const admin = async () => ok(await sb.rpc('is_admin')) === true
  return {
    async load(all) {
      let q = sb.from('products').select('*').order('created_at', { ascending: false }).order('slug').limit(1000); if (!all) q = q.eq('active', true)
      const [p, c, s] = await Promise.all([q, sb.from('categories').select('*').order('position'), sb.from('site_content').select('key,value')])
      const content = clone(CONTENT) as unknown as Record<string, unknown>
      for (const r of ok(s)!) content[r.key] = Array.isArray(r.value) ? r.value : { ...content[r.key] as object, ...r.value }
      return { products: ok(p) as Product[], categories: ok(c) as Category[], content: content as unknown as Content }
    },
    async createOrder(lines, key, expected, i) { return ok(await sb.rpc('create_order', { p_items: lines.map(l => ({ slug: l.slug, qty: l.qty })), p_key: key, p_expected: expected, p_name: i.name, p_delivery: i.delivery, p_place: i.place, p_province: i.province, p_zip: i.zip, p_ship_to: i.ship_to })) as OrderResult },
    async session() { return !!(await sb.auth.getSession()).data.session && admin() },
    async login(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error('El correo o la contraseña no son correctos.'); if (!await admin()) { await sb.auth.signOut(); throw new Error('Esta cuenta no tiene permiso de administrador.') } },
    async logout() { await sb.auth.signOut() },
    async saveProducts(changes) { ok(await sb.rpc('save_products', { p_items: changes })) },
    async saveCategories(list, removed) { checkCats(list); if (removed.length) { const r = await sb.from('categories').delete().in('slug', removed); if (r.error) throw new Error('Esa categoría todavía tiene perfumes.') } ok(await sb.from('categories').upsert(list)) },
    async saveContent(key, value) { checkContent(key, value); ok(await sb.from('site_content').upsert({ key, value })) },
    async orders({ status, q, before, limit }) { return ok(await sb.rpc('orders_page', { p_status: status ?? null, p_q: q ?? null, p_before: before ?? null, p_limit: limit ?? 50 })) as { total: number; rows: Order[] } },
    async orderStats() { return ok(await sb.rpc('order_stats')) as OrderStats },
    async setStatus(id, from, s) { ok(await sb.rpc('set_order_status', { p_order: id, p_from: from, p_status: s })) },
    async discard(urls) { const l = urls.flatMap(u => u.split('/imagenes/')[1] ?? []); if (l.length) await sb.storage.from('imagenes').remove(l) },
    async uploadExact(b, hash) {
      await webImage(b); const path = `${hash}.${({ 'image/webp': 'webp', 'image/png': 'png' } as Record<string, string>)[b.type] ?? 'jpg'}`, r = await sb.storage.from('imagenes').upload(path, b, { contentType: b.type, cacheControl: '31536000' }), there = !!r.error && /exist|duplicate/i.test(r.error.message)
      if (r.error && !there) throw new Error(r.error.message); return { url: sb.storage.from('imagenes').getPublicUrl(path).data.publicUrl, fresh: !there }
    },
    async upload(f, min) { const b = await shrink(f, 1400, min), path = `${crypto.randomUUID()}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`; ok(await sb.storage.from('imagenes').upload(path, b, { contentType: b.type, cacheControl: '31536000' })); return sb.storage.from('imagenes').getPublicUrl(path).data.publicUrl }
  }
}
let inst: Promise<Api> | undefined
// La condición va escrita acá para que la versión real no incluya la demostración ni su catálogo.
export const api = () => inst ??= !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ? Promise.resolve(demoApi()) : supabaseApi()
export const resetDemo = () => { try { localStorage.removeItem('muri-demo-3') } catch { /* nada */ } forget(); inst = undefined }

/** Sesión vencida o sin permiso: el panel ofrece volver a ingresar. */
export const AUTH = 'Tu sesión venció o no tiene permiso. Volvé a ingresar.'
export function errorText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e)
  if (m.startsWith('SIN_STOCK')) return 'No alcanza el stock: ' + m.slice(11)
  const about = m.slice(m.indexOf(':') + 2)
  if (m.startsWith('PRODUCTO_DUPLICADO')) return `${about}: ya existe un perfume igual. Editá el que está cargado.`
  if (m.startsWith('CAMBIO_MIENTRAS')) return `${about} cambió mientras lo editabas, por una venta o desde otro dispositivo. No se guardó nada.`
  if (m.startsWith('TIENE_HISTORIAL')) return `${about} figura en pedidos, así que no se puede eliminar. Despublicalo: deja de venderse y el historial queda.`
  if (/precios_escalonados/.test(m)) return 'Los precios no son coherentes: cada escalón tiene que ser igual o menor al anterior, y una oferta necesita tu confirmación.'
  if (/violates check constraint|invalid input syntax|value too long/.test(m)) return 'Hay un dato que no es válido. No se guardó nada.'
  if (/jwt|permission denied|row-level security/i.test(m)) return AUTH
  return ({ PRODUCTO_REPETIDO: 'El mismo perfume aparece dos veces en el cambio. No se guardó nada.', PRODUCTO_INEXISTENTE: 'Ese perfume ya no existe. Actualizá el panel.', PRODUCTO_INVALIDO: 'Hay un dato que no es válido. No se guardó nada.', CONTENIDO_INVALIDO: 'Hay un dato que no se puede publicar. Revisá enlaces, imágenes, WhatsApp y zona.', PEDIDO_CAMBIO: 'Ese pedido ya cambió de estado desde otra pantalla. Lo actualizamos: revisalo antes de seguir.', PEDIDO_INEXISTENTE: 'Ese pedido ya no existe.', SIN_ESPACIO: 'Este navegador no tiene más lugar para la demostración. No se guardó esto último; lo anterior sigue. Guardá una copia, y dejá las fotos que faltan en una carpeta con su nombre: se cargan juntas en la tienda real.', PRECIO_CAMBIO: 'Algunos precios se actualizaron. Revisá el total y volvé a finalizar.', PRODUCTO_NO_DISPONIBLE: 'Un perfume del carrito dejó de estar disponible. Lo actualizamos.', DEMASIADOS_PEDIDOS: 'Hay muchos pedidos en este momento. Probá de nuevo en un minuto.', PEDIDO_INVALIDO: 'No pudimos leer el pedido. Revisá las cantidades.', DATOS_INCOMPLETOS: 'Faltan datos: revisá tu nombre, la modalidad y la localidad.', SIN_DESTINATARIO: 'Por ahora no podemos recibir pedidos por WhatsApp.', NO_AUTORIZADO: AUTH } as Record<string, string>)[m] ?? (/fetch|network/i.test(m) ? 'No hay conexión. Revisá internet y probá de nuevo.' : /out of range/i.test(m) ? 'No pudimos leer el pedido. Revisá las cantidades.' : m)
}
