import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ZONE, contentError, waOk, zone } from '../src/lib/content.ts'
import { CONTENT } from '../src/data/contenido.ts'
test('el contenido inicial es válido y no trae datos sin confirmar', () => {
  for (const k of ['settings', 'home', 'testimonials', 'stats', 'faqs', 'banners'] as const) assert.equal(contentError(k, CONTENT[k]), '')
  const s = CONTENT.settings; assert.deepEqual([s.whatsapp, s.instagram_url, s.mercadolibre_url, s.ml_sales, s.ml_reputation, CONTENT.testimonials.length], ['', '', '', '', '', 0])
})
test('WhatsApp necesita un número completo', () => { assert.equal(waOk(''), false); assert.equal(waOk('1155'), false); assert.equal(waOk('+54 9 11 0000-0000'), true); for (const n of ['541100000000', '91100000000', '1100000000', '54911000000', '549110000000000', '5490110000000', '15551234567']) assert.equal(waOk(n), false, n); assert.match(contentError('settings', { ...CONTENT.settings, whatsapp: '1155' }), /WhatsApp/) })
test('nunca se publica una dirección exacta', () => {
  assert.equal(zone('Calle Falsa 123, Lanús'), ZONE); assert.equal(zone(''), ZONE); assert.equal(zone('Lanús Oeste'), 'Lanús Oeste')
  assert.match(contentError('settings', { ...CONTENT.settings, map_query: 'Calle Falsa 123' }), /Zona del mapa/); assert.match(contentError('settings', { ...CONTENT.settings, pickup_text: 'Retirás en Av. Falsa 123.' }), /dirección exacta/)
})
test('Mercado Libre exige confirmar los datos y enlaces completos', () => {
  const s = { ...CONTENT.settings, mercadolibre_url: 'https://ejemplo.com/perfil', ml_sales: '1' }; assert.match(contentError('settings', s), /marcá que revisaste/); assert.equal(contentError('settings', { ...s, ml_confirmed: true }), ''); assert.match(contentError('settings', { ...s, ml_confirmed: true, instagram_url: 'javascript:alert(1)' }), /Instagram/)
})
test('un testimonio necesita permiso y no lleva datos privados', () => {
  const t = { name: 'Prueba', text: 'Texto de prueba', image: '', source: '', ok: true }; assert.equal(contentError('testimonials', [t]), ''); assert.match(contentError('testimonials', [{ ...t, ok: false }]), /permiso/); assert.match(contentError('testimonials', [{ ...t, text: 'Escribime al 11 0000-0000' }]), /teléfonos/); assert.match(contentError('testimonials', [{ ...t, text: '' }]), /falta/)
})

test('ningún teléfono real queda en el repositorio', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(f => f && existsSync(f) && !/\.(webp|png|jpg|svg|woff2?|ico)$|package-lock/.test(f)), hits: string[] = []
  // Celulares argentinos con código de país, con o sin separadores. Solo se aceptan números de ejemplo con ceros.
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/54[\s-]?9[\s-]?\d{2,4}[\s-]?\d{3,4}[\s-]?\d{4}/g)) if (!/0{6,8}$|12345678$/.test(m[0].replace(/\D/g, ''))) hits.push(f)
  assert.deepEqual(hits, [])
})
test('el transportista exige confirmar que acepta perfumes con alcohol', () => { const s = { ...CONTENT.settings, carrier: 'Transporte de prueba' }; assert.match(contentError('settings', s), /acepta perfumes con alcohol/); assert.equal(contentError('settings', { ...s, carrier_ok: true }), ''); assert.doesNotMatch(JSON.stringify(CONTENT), /disponibilidad|stock|devoluci/i) })
