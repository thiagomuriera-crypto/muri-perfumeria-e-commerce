import test from 'node:test'; import assert from 'node:assert/strict'
import { cents, hasAdvanced, nextStep, tierFor, tiers, toCent, totals, unitPrice } from '../src/lib/pricing.ts'
import { readFileSync } from 'node:fs'
import { PROVINCES, infoErrors, orderMessage } from '../src/lib/checkout.ts'
import { parseRows, plan } from '../src/lib/importer.ts'
import { EMPTY } from '../src/lib/products.ts'
import { linkMask, money, phoneMask, priceText, waLink } from '../src/lib/util.ts'
import { CONTENT } from '../src/data/contenido.ts'
import catalog from './datos/catalogo.json' with { type: 'json' }
import type { OrderInfo, Product } from '../src/lib/types.ts'
const p = (r: number, w: number | null, a: number | null, o: number | null = null) => ({ price_retail: r, price_wholesale: w, price_advanced: a, offer_price: o })
const all = catalog as Product[], real = all.filter(x => x.price_retail)
test('dos escalones: 1 o 2 minorista y desde 3 mayorista, sin tope', () => { assert.deepEqual([1, 2, 3, 5, 6, 11, 12, 40].map(u => tierFor(u)), [1, 1, 2, 2, 2, 2, 2, 2]); assert.deepEqual(tiers().map(t => t.range), ['1 a 2', 'Desde 3']) })
test('el tercer escalón está apagado aunque haya precios cargados, y se puede activar', () => { const l = [{ active: true, price_advanced: 80 }]; assert.equal(CONTENT.settings.advanced_on, false); assert.deepEqual([hasAdvanced(false, l), hasAdvanced(undefined, l), hasAdvanced(true, []), hasAdvanced(true, l)], [false, false, false, true]); assert.deepEqual([5, 6].map(u => tierFor(u, true)), [2, 3]); assert.equal(totals([{ product: p(100, 85, 80), qty: 6 }]).total, 510); assert.deepEqual(tiers(true).map(t => t.range), ['1 a 2', '3 a 5', '6 o más']) })
test('nada de lo público promete otro precio desde 6', () => { for (const u of [3, 5, 6, 7, 12]) assert.doesNotMatch(nextStep(u), /6|confirmar|consult|mejor precio|máximo/i); assert.doesNotMatch(JSON.stringify(CONTENT), /6 o más|desde 6|3 a 5/i) })
test('centavos exactos: sin errores de coma flotante y medio centavo hacia arriba', () => {
  assert.equal(.1 + .2 === .3, false); assert.equal(totals([{ product: p(.1, null, null), qty: 1 }, { product: p(.2, null, null), qty: 1 }]).total, .3); assert.deepEqual([45740.625, 52434.375, 1.005, 49087.5, 63000].map(toCent), [45740.63, 52434.38, 1.01, 49087.5, 63000])
  assert.deepEqual([63000, 49087.5, 45740.63, 1234567.05, 0].map(money), ['$63.000', '$49.087,50', '$45.740,63', '$1.234.567,05', '$0']); assert.deepEqual([null, 63000, 49087.5].map(priceText), ['', '63000', '49087,50'])
  for (const x of real) for (const v of [x.price_retail!, x.price_wholesale!]) { assert.equal(cents(v), Math.round(cents(v))); assert.equal(cents(v) / 100, v, x.slug) }
})
test('totales, ahorro y cruces con el catálogo entero, en 1, 2, 3, 6, 11 y 12 unidades', () => {
  for (const [i, a] of real.entries()) { const b = real[(i + 7) % real.length]; for (const [x, y] of [[1, 0], [1, 1], [1, 2], [1, 1], [3, 3], [6, 5], [6, 6]]) { const t = totals([{ product: a, qty: x }, ...y ? [{ product: b, qty: y }] : []]), w = x + y >= 3, u = (q: Product) => cents(w ? q.price_wholesale! : q.price_retail!); assert.equal(cents(t.total), x * u(a) + y * u(b)); assert.equal(cents(t.retail), x * cents(a.price_retail!) + y * cents(b.price_retail!)); assert.equal(cents(t.savings), cents(t.retail) - cents(t.total)); assert.ok(w ? t.savings > 0 : t.savings === 0) } }
})
test('sin precio no hay importe', () => { const none = all.filter(x => x.price_retail == null); assert.equal(none.length, 7); assert.ok(none.every(x => unitPrice(x, 1) === null && unitPrice(x, 2) === null)) })
test('el destino se muestra tapado', () => { const url = waLink('+54 9 11 0000-0000', 'Hola, MURI'); assert.equal(url, 'https://wa.me/5491100000000?text=Hola%2C%20MURI'); assert.equal(phoneMask('5491100000000'), '+54 9 11 •••• ••00'); assert.equal(linkMask(url), 'https://wa.me/54911••••••00?text=Hola%2C%20MURI') })
const who = (o: Partial<OrderInfo>): OrderInfo => ({ name: 'Ana', delivery: '', place: '', province: '', zip: '', ship_to: '', ...o })
test('tres perfumes distintos pasan todos a mayorista', () => { const t = totals([p(100, 85, 80), p(200, 170, 160), p(300, 255, 240)].map(product => ({ product, qty: 1 }))); assert.equal(t.total, 510); assert.equal(t.savings, 90) })
test('bajar de 3 a 2 vuelve a minorista', () => assert.equal(totals([{ product: p(100, 85, 80), qty: 2 }]).savings, 0))
test('con el tercer escalón activado no acumula descuentos', () => assert.equal(totals([{ product: p(100, 85, 80), qty: 6 }], true).total, 480))
test('sin precio avanzado usa el mayorista', () => assert.equal(unitPrice(p(100, 85, null), 3), 85))
test('la oferta solo gana si es más baja', () => { assert.equal(unitPrice(p(100, 85, 80, 90), 1), 90); assert.equal(unitPrice(p(100, 85, 80, 90), 2), 85) })
test('mensajes', () => { assert.match(nextStep(1), /Sumá 2 perfumes más/); assert.match(nextStep(5, true), /a un perfume/) })
const order = { number: 7, tier: 2 as const, units: 3, total: 156300, savings: 27500, items: [{ title: 'Lattafa Khamrah', qty: 2, unit_price: 53600 }, { title: 'Lattafa Yara Moi', qty: 1, unit_price: 49100 }] }
test('mensaje de WhatsApp', () => {
  const m = orderMessage(order, who({ name: ' Ana\n ', delivery: 'envio', place: ' Rosario ', province: 'Santa Fe', zip: '2000', ship_to: 'domicilio' }))
  assert.equal(m, 'Hola, MURI. Soy Ana. Quiero hacer este pedido:\n\n1. Lattafa Khamrah\n2 x $53.600 = $107.200\n\n2. Lattafa Yara Moi\n1 x $49.100 = $49.100\n\nCantidad: 3 perfumes\nTarifa: mayorista\nSubtotal a precio minorista: $183.800\nAhorro: $27.500\nTotal de los perfumes: $156.300\nEnvío: no incluido\n\nEntrega: envío por Correo Argentino, a cotizar, Rosario, Santa Fe, CP 2000, prefiere a domicilio\nPedido N.º 7\n\nQueda sujeto a que me confirmen el pago y la entrega.')
  assert.match(orderMessage(order, who({ delivery: 'moto', place: 'Lanús', province: 'Buenos Aires', zip: '1824' })), /Entrega: motomensajería en el día, a cotizar, Lanús, Buenos Aires\n/); assert.match(orderMessage(order, who({ delivery: 'retiro', place: 'no va' }), true), /^MENSAJE DE PRUEBA[\s\S]*Entrega: retiro coordinado en Remedios de Escalada\n/); assert.doesNotMatch(orderMessage({ ...order, savings: 0 }, who({ delivery: 'retiro' })), /Ahorro|Subtotal|Envío/); assert.doesNotMatch(orderMessage({ ...order, units: 6 }, who({ delivery: 'retiro' })), /desde 6|a confirmar/); assert.match(orderMessage({ ...order, savings: 12.5, total: 98.25, items: [{ title: 'X', qty: 3, unit_price: 32.75 }] }, who({ delivery: 'retiro' })), /3 x \$32,75 = \$98,25[\s\S]*minorista: \$110,75\nAhorro: \$12,50\nTotal de los perfumes: \$98,25/)
})
test('datos mínimos de entrega', () => { const e = (o: Partial<OrderInfo>) => Object.keys(infoErrors(who(o))), S = { place: 'Rosario', province: 'Santa Fe' }; assert.deepEqual(e({ name: ' ' }), ['name', 'delivery']); assert.deepEqual(e({ delivery: 'retiro' }), []); assert.deepEqual(e({ delivery: 'moto', place: ' a ' }), ['province', 'place']); assert.deepEqual(e({ delivery: 'moto', ...S }), []); assert.deepEqual(e({ delivery: 'envio', ...S }), ['zip']); assert.deepEqual(['2000', 's2000abc', '200', '20000'].map(zip => e({ delivery: 'envio', ...S, zip }).length), [0, 0, 1, 1]); assert.deepEqual(e({ delivery: 'envio', ...S, province: 'Narnia', zip: '2000' }), ['province']) })
test('las provincias son las mismas en la web y en la base', () => { const sql = readFileSync('supabase/migrations/0001_muri.sql', 'utf8').match(/v_provinces constant text\[\] := array\[([^\]]*)\]/)![1]; assert.deepEqual([...sql.matchAll(/'([^']+)'/g)].map(x => x[1]), PROVINCES) })
test('cruces de escalón con modelos distintos', () => { const A = p(100, 85, 80), B = p(200, 170, 160), t = (a: number, b: number) => { const x = totals([{ product: A, qty: a }, { product: B, qty: b }], true); return [x.tier, x.total, x.savings] }; assert.deepEqual([t(1, 1), t(1, 2), t(1, 1)], [[1, 300, 0], [2, 425, 75], [1, 300, 0]]); assert.deepEqual([t(3, 2), t(3, 3), t(3, 2)], [[2, 595, 105], [3, 720, 180], [2, 595, 105]]) })
test('importa el Excel de costos sin leer costos y avisa duplicados', () => {
  const rows = [['GESTIÓN'], ['PRODUCTO', 'COSTO COMPRA USD', 'PRECIO MINORISTA', 'PRECIO MAYORISTA', 'STOCK'], ['Lattafa Khamrah 100ml', 1, 63049, 53550, 4], ['Hawas ice', 1, 2000, 1500, ''], ['Hawas ice', 1, 3000, 2500, ''], ['Lattafa Nuevo 100ml', 1, 1000, 2000, '']]
  const cur = [{ ...EMPTY, brand: 'Lattafa', name: 'Khamrah', slug: 'lattafa-khamrah', import_key: 'lattafa-khamrah-100ml', stock: null, price_retail: 1, price_wholesale: 1, price_advanced: null, offer_price: null } as Product]
  const r = plan(parseRows(rows), cur); assert.equal(r.update.length, 1); assert.equal(r.update[0].p.price_retail, 63049); assert.equal(r.update[0].p.stock, 4); assert.equal(r.create.length, 0); assert.equal(r.issues.length, 2); assert.match(r.issues[0], /repetido con datos distintos/); assert.ok(!JSON.stringify(r).includes('COSTO'))
})
