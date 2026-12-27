import catalog from '../data/catalogo.json'
import { CONTENT, DEMO } from '../data/contenido.ts'
import { totals, unitPrice } from './pricing.ts'
import { infoErrors } from './checkout.ts'
import type { Category, Content, Line, Order, OrderInfo, OrderResult, OrderStatus, Product } from './types.ts'
import { shrink, title } from './util.ts'

export interface Api {
  load(admin?: boolean): Promise<{ products: Product[]; categories: Category[]; content: Content }>
  createOrder(lines: Line[], key: string, expected: number, info: OrderInfo): Promise<OrderResult>
  session(): Promise<boolean>; login(email: string, password: string): Promise<void>; logout(): Promise<void>
  saveProducts(list: Product[]): Promise<void>; deleteProduct(slug: string): Promise<void>
  saveCategories(list: Category[], removed: string[]): Promise<void>
  saveContent<K extends keyof Content>(key: K, value: Content[K]): Promise<void>
  orders(): Promise<Order[]>; setStatus(id: string, s: OrderStatus): Promise<void>
  upload(f: File): Promise<string>
}
const env = import.meta.env
export const IS_DEMO = !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY
export const IS_PREVIEW = env.MODE === 'preview'
const CATS: Category[] = [{ slug: 'arabes', name: 'Perfumes árabes', position: 1 }, { slug: 'disenador', name: 'Perfumes de diseñador', position: 2 }]
const clone = <T,>(x: T): T => structuredClone(x)

// ───────── Modo demostración: todo vive en este navegador ─────────
function demoApi(): Api {
  const KEY = 'muri-demo-1'
  type DB = { products: Product[]; categories: Category[]; content: Content; orders: Order[]; keys: Record<string, number> }
  const fresh = (): DB => ({ categories: CATS, content: CONTENT, orders: [], keys: {}, products: (catalog as Product[]).map(p => ({ ...p,
    price_advanced: p.price_retail && Math.round(p.price_retail * (1 - DEMO.advancedDiscount) / 100) * 100, bestseller: DEMO.bestseller.includes(p.slug), is_new: DEMO.is_new.includes(p.slug) })) })
  let db = clone(fresh()), last = ''
  // Cada operación parte de lo último guardado: otra pestaña (el panel) pudo cambiarlo.
  const sync = () => { try { const v = localStorage.getItem(KEY); if (v && v !== last) { const x: DB = JSON.parse(v); x.content.home = { ...CONTENT.home, ...x.content.home }; x.content.settings = { ...CONTENT.settings, ...x.content.settings }; db = x; last = v } } catch { /* se sigue con lo que hay en memoria */ } }
  const commit = () => { const v = JSON.stringify(db); try { localStorage.setItem(KEY, v); last = v } catch { /* sin almacenamiento: dura hasta recargar */ } }
  const ops: Api = {
    async load(admin) { return clone({ products: admin ? db.products : db.products.filter(p => p.active), categories: db.categories, content: db.content }) },
    async createOrder(lines, key, expected, info) {
      if (Object.keys(infoErrors(info)).length) throw new Error('DATOS_INCOMPLETOS')
      let o = db.orders.find(x => x.number === db.keys[key])
      if (!o) {
        const full = lines.map(l => { const product = db.products.find(p => p.slug === l.slug && p.active && p.price_retail != null); if (!product) throw new Error('PRODUCTO_NO_DISPONIBLE'); return { product, qty: l.qty } })
        const bad = full.filter(l => l.product.stock != null && l.product.stock < l.qty); if (bad.length) throw new Error('SIN_STOCK: ' + bad.map(l => `${title(l.product)} (quedan ${l.product.stock})`).join(', '))
        const t = totals(full); if (t.total !== expected) throw new Error('PRECIO_CAMBIO')
        o = { id: crypto.randomUUID(), number: db.orders.length + 1, status: 'pendiente', customer_name: info.name, delivery: info.delivery, place: info.place || null, tier: t.tier, units: t.units, retail_total: t.retail, total: t.total, savings: t.savings, created_at: new Date().toISOString(), confirmed_at: null,
          items: full.map(l => ({ slug: l.product.slug, title: title(l.product), qty: l.qty, retail_price: l.product.price_retail!, unit_price: unitPrice(l.product, t.tier)! })) }
        db.orders.push(o); db.keys[key] = o.number; commit()
      }
      return clone(o)
    },
    async session() { return true }, async login() {}, async logout() {},
    async saveProducts(list) { for (const p of list) { const i = db.products.findIndex(x => x.slug === p.slug); if (i < 0) db.products.push(clone(p)); else db.products[i] = clone(p) } commit() },
    async deleteProduct(slug) { db.products = db.products.filter(p => p.slug !== slug); commit() },
    async saveCategories(list, removed) { if (db.products.some(p => removed.includes(p.category))) throw new Error('Esa categoría todavía tiene perfumes.'); db.categories = clone(list); commit() },
    async saveContent(key, value) { db.content[key] = clone(value); commit() },
    async orders() { return clone(db.orders).reverse() },
    async setStatus(id, s) {
      const o = db.orders.find(x => x.id === id)!; if (o.status === s) return
      const find = (i: { slug?: string }) => db.products.find(p => p.slug === i.slug)
      if (s === 'confirmado') {
        const bad = o.items.filter(i => { const p = find(i); return !p || p.stock == null || p.stock < i.qty })
        if (bad.length) throw new Error('SIN_STOCK: ' + bad.map(i => { const p = find(i); return `${i.title} (${!p ? 'eliminado del catálogo' : p.stock == null ? 'stock sin cargar' : `stock ${p.stock}, pedido ${i.qty}`})` }).join(', '))
        o.items.forEach(i => { find(i)!.stock! -= i.qty })
      } else if (o.status === 'confirmado') o.items.forEach(i => { const p = find(i); if (p) p.stock = (p.stock ?? 0) + i.qty })
      o.status = s; o.confirmed_at = s === 'confirmado' ? new Date().toISOString() : null; commit()
    },
    async upload(f) { const b = await shrink(f, 900); return new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b) }) }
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
    async createOrder(lines, key, expected, i) { return ok(await sb.rpc('create_order', { p_items: lines.map(l => ({ slug: l.slug, qty: l.qty })), p_key: key, p_expected: expected, p_name: i.name, p_delivery: i.delivery, p_place: i.place })) as OrderResult },
    async session() { return !!(await sb.auth.getSession()).data.session && admin() },
    async login(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw new Error('El correo o la contraseña no son correctos.'); if (!await admin()) { await sb.auth.signOut(); throw new Error('Esta cuenta no tiene permiso de administrador.') } },
    async logout() { await sb.auth.signOut() },
    async saveProducts(list) { const known = list.filter(p => p.id), fresh = list.filter(p => !p.id); if (known.length) ok(await sb.from('products').upsert(known)); if (fresh.length) ok(await sb.from('products').insert(fresh)) },
    async deleteProduct(slug) { ok(await sb.from('products').delete().eq('slug', slug)) },
    async saveCategories(list, removed) { if (removed.length) { const r = await sb.from('categories').delete().in('slug', removed); if (r.error) throw new Error('Esa categoría todavía tiene perfumes.') } ok(await sb.from('categories').upsert(list)) },
    async saveContent(key, value) { ok(await sb.from('site_content').upsert({ key, value })) },
    async orders() { const r = ok(await sb.from('orders').select('*, items:order_items(title,qty,unit_price,retail_price)').order('created_at', { ascending: false }).limit(300)); return r as unknown as Order[] },
    async setStatus(id, s) { ok(await sb.rpc('set_order_status', { p_order: id, p_status: s })) },
    async upload(f) { const b = await shrink(f), path = `${crypto.randomUUID()}.webp`; ok(await sb.storage.from('imagenes').upload(path, b, { contentType: 'image/webp', cacheControl: '31536000' })); return sb.storage.from('imagenes').getPublicUrl(path).data.publicUrl }
  }
}
let inst: Promise<Api> | undefined
export const api = () => inst ??= IS_DEMO ? Promise.resolve(demoApi()) : supabaseApi()
export const resetDemo = () => { try { localStorage.removeItem('muri-demo-1') } catch { /* nada */ } inst = undefined }

export function errorText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e)
  if (m.startsWith('SIN_STOCK')) return 'No alcanza el stock: ' + m.slice(11)
  return ({ PRECIO_CAMBIO: 'Algunos precios se actualizaron. Revisá el total y volvé a finalizar.', PRODUCTO_NO_DISPONIBLE: 'Un perfume del carrito dejó de estar disponible. Lo actualizamos.', DEMASIADOS_PEDIDOS: 'Hay muchos pedidos en este momento. Probá de nuevo en un minuto.', PEDIDO_INVALIDO: 'No pudimos leer el pedido. Revisá las cantidades.', DATOS_INCOMPLETOS: 'Faltan datos: revisá tu nombre, la modalidad y la localidad.', SIN_DESTINATARIO: 'Por ahora no podemos recibir pedidos por WhatsApp.', NO_AUTORIZADO: 'Tu sesión no tiene permiso. Volvé a ingresar.' } as Record<string, string>)[m] ?? (/fetch|network/i.test(m) ? 'No hay conexión. Revisá internet y probá de nuevo.' : /out of range/i.test(m) ? 'No pudimos leer el pedido. Revisá las cantidades.' : m)
}
