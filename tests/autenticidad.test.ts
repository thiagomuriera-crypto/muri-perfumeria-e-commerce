import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GENERAL, MARCAS, guia } from '../src/data/autenticidad.ts'
const all = JSON.parse(readFileSync(new URL('../src/data/catalogo.json', import.meta.url), 'utf8')) as { brand: string }[]
test('cada marca del catálogo tiene su guía y una marca nueva usa la general', () => { for (const b of new Set(all.map(p => p.brand))) assert.ok(MARCAS[b], b); assert.equal(guia('Marca nueva'), GENERAL) })
test('solo se promete QR o etiqueta en las marcas que lo publican, con su fuente', () => {
  for (const [b, g] of Object.entries(MARCAS)) { const t = g.pasos.join(' '); assert.ok(g.pasos.length >= 3, b); if (g.oficial) { assert.match(g.fuente ?? '', /^https:\/\//, b); if (g.sitio) assert.ok(t.includes(g.sitio), b) } else { assert.equal(g.sitio, undefined, b); assert.doesNotMatch(t, /QR|hologr/i, b) } }
  assert.deepEqual(Object.keys(MARCAS).filter(b => MARCAS[b].oficial).sort(), ['Afnan', 'Al Haramain', 'French Avenue', 'Lattafa', 'Rasasi'])
})
