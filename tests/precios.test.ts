import test from 'node:test'; import assert from 'node:assert/strict'
import { nextStep, tierFor, totals, unitPrice } from '../src/lib/pricing.ts'
import { infoErrors, orderMessage } from '../src/lib/checkout.ts'
import { parseRows, plan } from '../src/lib/importer.ts'
import { EMPTY } from '../src/lib/products.ts'
import type { Product } from '../src/lib/types.ts'
const p = (r: number, w: number | null, a: number | null, o: number | null = null) => ({ price_retail: r, price_wholesale: w, price_advanced: a, offer_price: o })
test('escalas', () => assert.deepEqual([1, 2, 3, 5, 6, 40].map(tierFor), [1, 1, 2, 2, 3, 3]))
test('tres perfumes distintos pasan todos a mayorista', () => { const t = totals([p(100, 85, 80), p(200, 170, 160), p(300, 255, 240)].map(product => ({ product, qty: 1 }))); assert.equal(t.total, 510); assert.equal(t.savings, 90) })
test('bajar de 3 a 2 vuelve a minorista', () => assert.equal(totals([{ product: p(100, 85, 80), qty: 2 }]).savings, 0))
test('no acumula descuentos', () => assert.equal(totals([{ product: p(100, 85, 80), qty: 6 }]).total, 480))
test('sin precio avanzado usa el mayorista', () => assert.equal(unitPrice(p(100, 85, null), 3), 85))
test('la oferta solo gana si es más baja', () => { assert.equal(unitPrice(p(100, 85, 80, 90), 1), 90); assert.equal(unitPrice(p(100, 85, 80, 90), 2), 85) })
test('mensajes', () => { assert.match(nextStep(1), /Sumá 2 perfumes más/); assert.match(nextStep(5), /a un perfume/) })
const order = { number: 7, tier: 2 as const, units: 3, total: 156300, savings: 27500, items: [{ title: 'Lattafa Khamrah', qty: 2, unit_price: 53600 }, { title: 'Lattafa Yara Moi', qty: 1, unit_price: 49100 }] }
test('mensaje de WhatsApp', () => {
  const m = orderMessage(order, { name: ' Ana\n ', delivery: 'envio', place: 'Rosario,  Santa Fe' })
  assert.equal(m, 'Hola, MURI. Soy Ana. Quiero hacer este pedido:\n\n1. Lattafa Khamrah\n2 x $53.600 = $107.200\n\n2. Lattafa Yara Moi\n1 x $49.100 = $49.100\n\nCantidad: 3 perfumes\nTarifa: mayorista\nSubtotal a precio minorista: $183.800\nAhorro: $27.500\nTotal de los perfumes: $156.300\n\nEntrega: envío a Rosario, Santa Fe\nPedido N.º 7\n\nQueda sujeto a que me confirmen el stock, el pago y la entrega.')
  assert.match(orderMessage(order, { name: 'Ana', delivery: 'dia', place: 'Lanús' }), /en el día en Lanús, si tienen cobertura/); assert.match(orderMessage(order, { name: 'Ana', delivery: 'retiro', place: 'no va' }, true), /^MENSAJE DE PRUEBA[\s\S]*Entrega: retiro coordinado en Remedios de Escalada\n/); assert.doesNotMatch(orderMessage({ ...order, savings: 0 }, { name: 'Ana', delivery: 'retiro', place: '' }), /Ahorro|Subtotal/)
})
test('datos mínimos de entrega', () => { const e = (name: string, delivery: '' | 'retiro' | 'envio' | 'dia', place = '') => Object.keys(infoErrors({ name, delivery, place })); assert.deepEqual(e(' ', ''), ['name', 'delivery']); assert.deepEqual(e('Ana', 'retiro'), []); assert.deepEqual(e('Ana', 'envio', '  a '), ['place']); assert.deepEqual(e('Ana', 'dia'), ['place']); assert.deepEqual(e('Ana', 'dia', 'Banfield'), []) })
test('cruces de escalón con modelos distintos', () => { const A = p(100, 85, 80), B = p(200, 170, 160), t = (a: number, b: number) => { const x = totals([{ product: A, qty: a }, { product: B, qty: b }]); return [x.tier, x.total, x.savings] }; assert.deepEqual([t(1, 1), t(1, 2), t(1, 1)], [[1, 300, 0], [2, 425, 75], [1, 300, 0]]); assert.deepEqual([t(3, 2), t(3, 3), t(3, 2)], [[2, 595, 105], [3, 720, 180], [2, 595, 105]]) })
test('importa el Excel de costos sin leer costos y avisa duplicados', () => {
  const rows = [['GESTIÓN'], ['PRODUCTO', 'COSTO COMPRA USD', 'PRECIO MINORISTA', 'PRECIO MAYORISTA', 'STOCK'], ['Lattafa Khamrah 100ml', 1, 63049, 53550, 4], ['Hawas ice', 1, 2000, 1500, ''], ['Hawas ice', 1, 3000, 2500, ''], ['Lattafa Nuevo 100ml', 1, 1000, 2000, '']]
  const cur = [{ ...EMPTY, brand: 'Lattafa', name: 'Khamrah', slug: 'lattafa-khamrah', import_key: 'lattafa-khamrah-100ml', stock: null, price_retail: 1, price_wholesale: 1, price_advanced: null, offer_price: null } as Product]
  const r = plan(parseRows(rows), cur, true); assert.equal(r.update.length, 1); assert.equal(r.update[0].p.price_retail, 63000); assert.equal(r.update[0].p.stock, 4); assert.equal(r.create.length, 0); assert.equal(r.issues.length, 2); assert.match(r.issues[0], /repetido con datos distintos/); assert.ok(!JSON.stringify(r).includes('COSTO'))
})
