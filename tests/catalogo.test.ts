// El catálogo que se publica: coherente, sin precios a medias y con la semilla de la base al día.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import real from '../src/data/catalogo.json' with { type: 'json' }
import type { Product } from '../src/lib/types.ts'
const all = real as unknown as Product[]
test('cada perfume tiene sus dos precios, o ninguno y se consulta; nadie lleva stock', () => {
  assert.equal(new Set(all.map(p => p.slug)).size, all.length); assert.ok(all.every(p => p.stock === null))
  for (const p of all) if (p.price_retail == null) assert.equal(p.price_wholesale, null, p.slug); else assert.ok(p.price_wholesale! > 0 && p.price_wholesale! < p.price_retail, p.slug)
})
test('la semilla de la base trae los mismos precios y stock', () => {
  const sql = readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8').split('\n'), t = (v: number | null | undefined) => v == null ? 'null' : String(v)
  for (const p of all) { const row = sql.filter(l => l.startsWith(`('${p.slug}', `)); assert.equal(row.length, 1, p.slug); assert.ok(row[0].includes(`], ${[p.price_retail, p.price_wholesale, p.price_advanced, p.offer_price, p.stock].map(t).join(', ')}, true, `), p.slug) }
})
