import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { CLIMAS, ESCENAS, NOTAS } from '../src/data/escenas.ts'
import { FRASCOS } from '../src/data/frascos.ts'

const credits: string[][] = JSON.parse(readFileSync('src/data/creditos.json', 'utf8'))
test('cada ingrediente tiene su foto y su crédito', () => { for (const n of Object.keys(NOTAS)) { assert.ok(existsSync(`public/img/notas/${n}.webp`), n); const c = credits.find(x => x[0] === n); assert.ok(c?.[2] && c[3].startsWith('https://www.flickr.com/'), n) } })
test('cada escena usa notas y climas que existen', () => { assert.equal(new Set(ESCENAS.map(e => e.slug)).size, ESCENAS.length)
  for (const e of ESCENAS) { assert.ok(e.notas.length >= 3 && e.notas.length <= 7 && e.notas.every(n => n in NOTAS), e.slug); assert.ok(e.alto > 0 && e.alto <= 1) } })
test('cada clima tiene su fondo para computadora y celular', () => { for (const c of Object.keys(CLIMAS)) for (const m of ['', '-m']) assert.ok(existsSync(`public/img/ambientes/${c}${m}.webp`), c + m) })
test('las escenas no repiten datos comerciales', () => { const t = readFileSync('src/data/escenas.ts', 'utf8'); assert.doesNotMatch(t, /price|stock:|\$\s?\d/) })
test('las fotos de los frascos no están en el repositorio', () => { assert.deepEqual(FRASCOS, {}); assert.ok(!existsSync('public/img/frascos')) })
