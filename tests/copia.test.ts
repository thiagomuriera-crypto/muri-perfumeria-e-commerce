// Copia de la preparación, precios y stock faltantes, y datos para buscadores. Sin navegador.
import assert from 'node:assert/strict'
import test from 'node:test'
import catalog from './datos/catalogo.json' with { type: 'json' }
import { CONTENT } from '../src/data/contenido.ts'
import { compare, current, mark, open, pack, portable, restore, unzip, zip, type Data, type Target } from '../src/lib/paquete.ts'
import { applyChanges, gaps, risky } from '../src/lib/products.ts'
import { CATALOG, HOME, categoryMeta, productLd, productMeta } from '../src/lib/seo.ts'
import type { Product } from '../src/lib/types.ts'
const all = catalog as Product[], cats = [{ slug: 'arabes', name: 'Perfumes árabes', position: 1 }, { slug: 'disenador', name: 'Perfumes de diseñador', position: 2 }], K = 'lattafa-khamrah', N = 'afnan-9pm'
const webp = (n: number) => 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF0000WEBPVP8 '), Buffer.alloc(300, n)]).toString('base64'), bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer())
const base = (): Data => structuredClone({ products: all, categories: cats, content: CONTENT }), edit = (d: Data, slug: string, x: Partial<Product>) => { Object.assign(d.products.find(p => p.slug === slug)!, x); return d }
/** Tienda en memoria con las reglas del panel. */
function shop(d: Data, fail = '') { const up: string[] = []; const t: Target & { d: Data; up: string[] } = { d, up, async load() { return structuredClone(d) }, async uploadExact(b, h) { if (fail === h || fail === 'foto') throw new Error('corte'); up.push(h); return { url: 'data:image/webp;base64,' + Buffer.from(await b.arrayBuffer()).toString('base64'), fresh: true } }, async discard(u) { up.splice(0, u.length) }, async saveCategories(l) { d.categories = l }, async saveProducts(c) { if (fail === 'guardar') throw new Error('corte'); d.products = applyChanges(d.products, c, d.categories.map(x => x.slug), () => false) }, async saveContent(k, v) { d.content[k] = v } }; return t }
const full = () => { const d = edit(edit(edit(base(), K, { stock: 7, images: [webp(1), webp(2)], photo_real: true, photo_ai: true, photo_alt: 'Frasco', description: 'Texto propio', featured: true }), N, { stock: 0, images: [webp(1)], photo_real: true }), 'rayhaan-obsidian', { price_retail: 50000.5, price_wholesale: 45000 }); d.categories.push({ slug: 'nicho', name: 'Nicho', position: 3 }); edit(d, 'lattafa-atlas', { category: 'nicho' }); d.content.settings.whatsapp = '5491100000000'; d.content.settings.shipping_text = 'Envío propio'; d.content.home.founder_photo = webp(3); d.content.testimonials = [{ name: 'Persona', text: 'x', image: '', source: '', ok: true }]; return d }
const bring = async (o: Awaited<ReturnType<typeof open>>, t: ReturnType<typeof shop>, replace = true, stock = true) => { const cur = await current(t.d), p = compare(o, cur, replace, stock); return { p, done: await restore(t, o, cur, p, p.items.filter(i => !i.bad), p.sections.map(s => s.k)) } }

test('la copia lleva lo comercial y nada privado', async () => {
  const d = full(); Object.assign(d.products[0], { costo: 12345, proveedor: 'x' }); Object.assign(d.content.settings, { token: 'sb_secret_x' }); Object.assign(d, { orders: [{ customer_name: 'Persona' }] })
  const r = await pack(d), f = unzip(await bytes(r.blob)), json = new TextDecoder().decode(f.get('muri.json')); assert.equal(r.photos, 3, 'la foto repetida va una sola vez')
  assert.doesNotMatch(json, /"(costo|proveedor|token|orders|testimonials|whatsapp)"|12345|sb_secret|customer|5491100000000|data:image/); assert.match(json, /"stock": 0/); assert.match(json, /"stock": null/)
  assert.deepEqual([...f.keys()].filter(k => k.startsWith('fotos/')).sort(), ['fotos/lattafa-khamrah-2.webp', 'fotos/pagina.webp', d.products.findIndex(p => p.slug === N) < d.products.findIndex(p => p.slug === K) ? 'fotos/afnan-9pm.webp' : 'fotos/lattafa-khamrah.webp'].sort())
})
test('ida y vuelta en una tienda nueva: queda igual, y repetirla no hace nada', async () => {
  const d = full(), o = await open(await bytes((await pack(d)).blob)), t = shop(base()), { p } = await bring(o, t)
  assert.deepEqual(o.lost, []); assert.ok(p.items.length >= 4); assert.equal(await mark(t.d), await mark(d)); assert.deepEqual(portable(t.d), portable(d)); assert.equal(t.d.content.settings.whatsapp, ''); assert.deepEqual(t.d.content.testimonials, [])
  const again = compare(o, await current(t.d), true, true); assert.deepEqual([again.items.length, again.sections.length, again.same], [0, 0, d.products.length]); const n = t.up.length; await bring(o, t); assert.equal(t.up.length, n, 'no vuelve a subir fotos')
})
test('completar no pisa nada; reemplazar se elige, y el stock aparte', async () => {
  const o = await open(await bytes((await pack(full())).blob)), mine = () => edit(edit(base(), K, { stock: 2, description: 'Mío', price_retail: 70000 }), N, { stock: null })
  let t = shop(mine()); await bring(o, t, false, false); let k = t.d.products.find(p => p.slug === K)!; assert.deepEqual([k.stock, k.description, k.price_retail, k.images.length, k.photo_real, k.photo_ai, k.featured], [2, 'Mío', 70000, 2, true, true, false]); assert.equal(t.d.products.find(p => p.slug === N)!.stock, 0, 'un 0 completa un dato que faltaba')
  t = shop(mine()); await bring(o, t, true, false); k = t.d.products.find(p => p.slug === K)!; assert.deepEqual([k.stock, k.description, k.price_retail, k.featured], [2, 'Texto propio', 63000, true])
  // Lo que la copia no tiene, no se borra.
  t = shop(full()); const empty = await open(await bytes((await pack(base())).blob)); await bring(empty, t, true, true); k = t.d.products.find(p => p.slug === K)!; assert.deepEqual([k.stock, k.images.length, k.photo_real, k.photo_ai], [7, 2, true, true])
})
test('un perfume nuevo incompleto entra sin publicar; un duplicado se informa', async () => {
  const d = base(); d.products.push({ ...all[0], slug: 'marca-nueva', import_key: 'marca-nueva', brand: 'Marca', name: 'Nueva', stock: null, active: true }); const o = await open(await bytes((await pack(d)).blob)), t = shop(base()), { p } = await bring(o, t)
  assert.equal(p.items.length, 1); assert.equal(p.items[0].hidden, true); assert.equal(t.d.products.find(x => x.slug === 'marca-nueva')!.active, false)
  const other = base(); other.products = other.products.filter(x => x.slug !== K); other.products.push({ ...all.find(x => x.slug === K)!, slug: 'khamrah-otro', import_key: 'otro' }); assert.match(compare(o, await current(other), true, true).items.find(i => i.p.slug === K)!.bad, /ya existe/)
})
test('si algo falla no queda nada a medias, y se puede repetir', async () => {
  const d = full(), o = await open(await bytes((await pack(d)).blob)); for (const f of ['foto', 'guardar']) { const t = shop(base(), f), was = JSON.stringify(t.d.products); await assert.rejects(bring(o, t), /corte/); assert.equal(JSON.stringify(t.d.products), was); assert.deepEqual(t.up, [], 'las fotos sueltas se quitan') }
})
test('archivos dañados, ajenos o rearmados se rechazan con su motivo; una foto rota no arrastra al resto', async () => {
  const good = await bytes((await pack(full())).blob), f = unzip(good), again = (m: Map<string, Uint8Array<ArrayBuffer>>) => bytes(zip([...m])), txt = (s: string) => new TextEncoder().encode(s) as Uint8Array<ArrayBuffer>, j = JSON.parse(new TextDecoder().decode(f.get('muri.json')))
  await assert.rejects(open(good.slice(0, -400)), /dañada/); await assert.rejects(open(txt('hola')), /no es una copia/); await assert.rejects(open(txt('{"app":"otra"}')), /no es una copia/)
  const flip = good.slice(); flip[3000] ^= 1; await assert.rejects(open(flip), /dañada/); await assert.rejects(open(await again(new Map([...f, ['../x.sh', txt('x')]]))), /dañada/)
  const def = good.slice(), v = new DataView(def.buffer), at = v.getUint32(def.length - 6, true); v.setUint16(at + 10, 8, true); await assert.rejects(open(def), /volvió a comprimir/)
  const pic = [...f.keys()].find(k => k.includes('khamrah-2'))!, broken = new Map(f); broken.set(pic, txt('no es la foto')); const o = await open(await again(broken)); assert.deepEqual(o.lost, ['lattafa-khamrah-2.webp']); assert.equal(o.productos.find(p => p.slug === K)!.images!.length, 1)
  const bad = async (x: (y: typeof j) => void) => { const y = structuredClone(j); x(y); return open(await again(new Map([...f, ['muri.json', txt(JSON.stringify(y))]]))) }
  for (const x of [(y: typeof j) => { y.productos[0].slug = '../x' }, (y: typeof j) => { y.productos[0].brand = 5 }, (y: typeof j) => { y.productos.push(y.productos[0]) }, (y: typeof j) => { y.contenido.faqs = [null] }, (y: typeof j) => { y.contenido.settings.bar = 'x' }, (y: typeof j) => { y.contenido.banners = [{ title: 'x' }] }, (y: typeof j) => { y.contenido.banners[0].more = [null] }]) await assert.rejects(bad(x), /dañada/)
  const evil = await bad(y => { y.productos[0].images = ['https://malo.example/x.png', 'javascript:1']; y.productos[1].price_retail = -1; y.contenido.settings.whatsapp = '5491100000000' }); assert.deepEqual(evil.productos[0].images, []); assert.match(compare(evil, await current(base()), true, true).items.find(i => i.bad)!.bad, /mayor que cero/); assert.doesNotMatch(JSON.stringify(evil.contenido), /5491100000000/)
})
test('sigue leyendo los respaldos anteriores, con las fotos adentro', async () => {
  const d = full(), old = JSON.stringify({ app: 'muri', tipo: 'productos', version: 1, fecha: '2026-01-01', productos: portable(d).productos }), o = await open(new TextEncoder().encode(old) as Uint8Array<ArrayBuffer>); assert.equal(o.photos.size, 2); const t = shop(base()); t.d.categories = structuredClone(d.categories); await bring(o, t); assert.deepEqual(t.d.products.find(p => p.slug === K)!.images, [webp(1), webp(2)])
})
test('publicar sin precio se avisa; el stock es opcional', () => {
  const p = all.find(x => x.slug === K)!, off = { ...p, active: false }; assert.deepEqual(gaps({ price_retail: null }), ['sin precio']); assert.deepEqual(gaps({ price_retail: 1 }), [])
  assert.equal(risky(off, p), false); assert.equal(risky(off, { ...p, price_retail: null }), true); assert.equal(risky(off, { ...p, stock: 0 }), false); assert.equal(risky(p, { ...p, price_retail: null }), true); assert.equal(risky(p, { ...p, price_wholesale: null }), false); assert.equal(risky(null, off), false)
})
test('títulos y descripciones únicos; sin reseñas, y sin precio ni stock en el archivo fijo', () => {
  const l = [HOME, CATALOG, ...cats.map(categoryMeta), ...all.map(productMeta)]; for (const k of ['title', 'description', 'path'] as const) assert.equal(new Set(l.map(m => m[k])).size, l.length, k); assert.ok(l.every(m => m.description.length <= 160 && m.description.length > 50))
  const p = { ...all.find(x => x.slug === K)!, images: [webp(1)], photo_real: false }; const ia = { ...p, images: ['img/x.webp'], photo_real: true }; assert.match(JSON.stringify(productLd(ia, 'https://ejemplo.com', false)), /image"/); assert.doesNotMatch(JSON.stringify(productLd({ ...ia, photo_ai: true }, 'https://ejemplo.com', false)), /image"/); for (const live of [false, true]) assert.doesNotMatch(JSON.stringify(productLd(p, 'https://ejemplo.com', live)), /review|rating|image"/i)
  const ld = (x: Partial<Product>, live = true) => JSON.stringify(productLd({ ...p, ...x }, '', live)); assert.doesNotMatch(ld({ stock: 5 }, false), /offers|63000|InStock/); assert.match(ld({ stock: 5 }), /"price":63000.*InStock/); assert.match(ld({ stock: 0 }), /OutOfStock/); assert.doesNotMatch(ld({ stock: null }), /availability/); assert.doesNotMatch(ld({ price_retail: null, price_wholesale: null }), /offers/)
})
