import test from 'node:test'; import assert from 'node:assert/strict'
import { nextStep, tierFor, totals, unitPrice } from '../src/lib/pricing.ts'
import { orderMessage } from '../src/lib/util.ts'
import { parseRows, plan } from '../src/lib/importer.ts'
import type { Product } from '../src/lib/types.ts'
const p = (r: number, w: number | null, a: number | null, o: number | null = null) => ({ price_retail: r, price_wholesale: w, price_advanced: a, offer_price: o })
test('escalas', () => assert.deepEqual([1, 2, 3, 5, 6, 40].map(tierFor), [1, 1, 2, 2, 3, 3]))
test('tres perfumes distintos pasan todos a mayorista', () => { const t = totals([p(100, 85, 80), p(200, 170, 160), p(300, 255, 240)].map(product => ({ product, qty: 1 }))); assert.equal(t.total, 510); assert.equal(t.savings, 90) })
test('bajar de 3 a 2 vuelve a minorista', () => assert.equal(totals([{ product: p(100, 85, 80), qty: 2 }]).savings, 0))
test('no acumula descuentos', () => assert.equal(totals([{ product: p(100, 85, 80), qty: 6 }]).total, 480))
test('sin precio avanzado usa el mayorista', () => assert.equal(unitPrice(p(100, 85, null), 3), 85))
test('la oferta solo gana si es más baja', () => { assert.equal(unitPrice(p(100, 85, 80, 90), 1), 90); assert.equal(unitPrice(p(100, 85, 80, 90), 2), 85) })
test('mensajes', () => { assert.match(nextStep(1), /Sumá 2 perfumes más/); assert.match(nextStep(5), /a un perfume/) })
test('mensaje de WhatsApp', () => { const m = orderMessage({ number: 7, tier: 2, units: 3, total: 148400, savings: 26200, items: [{ title: 'Lattafa Khamrah', qty: 3, unit_price: 53600 }] }, 'Ana', 'envio'); assert.match(m, /3x Lattafa Khamrah — \$160\.800/); assert.match(m, /Tarifa aplicada: Mayorista\./); assert.match(m, /Ahorro total: \$26\.200\./) })
test('importa el Excel de costos sin leer costos y avisa duplicados', () => {
  const rows = [['GESTIÓN'], ['PRODUCTO', 'COSTO COMPRA USD', 'PRECIO MINORISTA', 'PRECIO MAYORISTA', 'STOCK'], ['Lattafa Khamrah 100ml', 1, 63049, 53550, 4], ['Hawas ice', 1, 2000, 1500, ''], ['Hawas ice', 1, 3000, 2500, ''], ['Lattafa Nuevo 100ml', 1, 1000, 2000, '']]
  const cur = [{ slug: 'lattafa-khamrah', import_key: 'lattafa-khamrah-100ml', stock: null, price_retail: 1, price_wholesale: 1, price_advanced: null, offer_price: null } as Product]
  const r = plan(parseRows(rows), cur, true); assert.equal(r.update.length, 1); assert.equal(r.update[0].price_retail, 63000); assert.equal(r.update[0].stock, 4); assert.equal(r.create.length, 1); assert.equal(r.create[0].stock, null); assert.equal(r.issues.length, 2); assert.ok(!JSON.stringify(r).includes('COSTO'))
})
