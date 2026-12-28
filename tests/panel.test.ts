import test from 'node:test'; import assert from 'node:assert/strict'
import catalog from '../src/data/catalogo.json' with { type: 'json' }
import { configError } from '../src/lib/config.ts'
import { cleanInfo } from '../src/lib/checkout.ts'
import { contentError } from '../src/lib/content.ts'
import { CONTENT } from '../src/data/contenido.ts'
import { fromBackup, parseCsv, parseRows, plan, priceSheet, readHeader, stockSheet, toBackup, toCsv } from '../src/lib/importer.ts'
import { undoable, EMPTY, applyChanges, creation, diff, duplicateOf, imageOk, inverse, newSlug, productError, price, rebase, whole } from '../src/lib/products.ts'
import type { Category, Product } from '../src/lib/types.ts'
const all = catalog as Product[], cats: Category[] = [{ slug: 'arabes', name: 'Perfumes árabes', position: 1 }, { slug: 'disenador', name: 'Perfumes de diseñador', position: 2 }], cs = cats.map(c => c.slug), none = () => false
const K = all.find(p => p.slug === 'lattafa-khamrah')!, mk = (x: Partial<Product>): Product => ({ ...EMPTY, slug: 'x-uno', import_key: 'x-uno', brand: 'X', name: 'Uno', ...x })
test('el catálogo actual cumple las reglas y no tiene duplicados', () => { for (const p of all) { assert.equal(productError(p, cs), null, p.slug); assert.equal(duplicateOf(p, all), undefined, p.slug) } })
test('los números escritos no se corrigen en silencio', () => { assert.deepEqual(['', ' ', '0', '63000', '63.000', '$ 63.000', '-5', '10,5', '6.30', 'abc', '1e5'].map(whole), [null, null, 0, 63000, 63000, 63000, NaN, NaN, NaN, NaN, NaN]); assert.deepEqual(['', '63000', '$ 49.087,50', '49087,5', '45740,63', '0,99', '49087.50', '49.087.50', '10,555', '-5', '5,', 'abc'].map(price), [null, 63000, 49087.5, 49087.5, 45740.63, .99, NaN, NaN, NaN, NaN, NaN, NaN]) })
test('precios, stock y ofertas inválidos se rechazan', () => {
  const e = (x: Partial<Product>) => productError(mk(x), cs)
  assert.equal(e({}), null); assert.equal(e({ price_retail: 49087.5, price_wholesale: 41278.13 }), null); assert.equal(e({ price_retail: 100, price_wholesale: 100, price_advanced: 100, stock: 0 }), null)
  for (const [x, re] of [[{ price_retail: 0 }, /mayor que cero/], [{ price_retail: 1.555 }, /centavos/], [{ price_retail: NaN }, /mayor que cero/], [{ photo_alt: 'x'.repeat(161) }, /largo/], [{ stock: -1 }, /stock/], [{ stock: 1.5 }, /stock/], [{ price_wholesale: 5 }, /falta el precio minorista/], [{ price_retail: 100, price_wholesale: 101 }, /supera/], [{ price_retail: 100, price_wholesale: 80, price_advanced: 81 }, /supera/], [{ price_retail: 100, offer_price: 90 }, /confirmá que la oferta/], [{ price_retail: 100, offer_price: 100, offer_ok: true }, /menor/], [{ category: 'otra' }, /categoría/], [{ gender: 'x' }, /género/], [{ ml: 0 }, /ml/], [{ name: ' ' }, /faltan/], [{ images: ['https://malo.example/a.png'] }, /imagen/]] as [Partial<Product>, RegExp][]) assert.match(e(x) ?? '', re)
})
test('solo se aceptan imágenes propias', () => {
  assert.deepEqual(['img/hero-1.webp', 'https://abc.supabase.co/storage/v1/object/public/imagenes/a-1.webp', 'data:image/webp;base64,AAAA'].map(imageOk), [true, true, true])
  for (const u of ['javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'img/../../x.png', '//malo.example/a.png', 'https://abc.supabase.co.malo.example/storage/v1/object/public/imagenes/a.webp', 'https://abc.supabase.co/storage/v1/object/public/otro/a.webp', 'img/a.svg', 'img/a.webp" onerror="x']) assert.equal(imageOk(u), false, u)
})
test('guardar es todo o nada, detecta choques y no toca otros campos', () => {
  const c = diff(K, { ...K, stock: 4 })!; assert.deepEqual([c.was, c.set], [{ stock: null }, { stock: 4 }]); assert.equal(diff(K, { ...K }), null)
  assert.throws(() => applyChanges(all, [c, { slug: 'no-existe', was: {}, set: { stock: 1 } }], cs, none), /INEXISTENTE/); assert.equal(K.stock, null)
  const sold = all.map(p => p === K ? { ...p, stock: 2 } : p); assert.throws(() => applyChanges(sold, [c], cs, none), /CAMBIO_MIENTRAS/)
  assert.deepEqual(rebase({ stock: null, name: K.name }, { stock: 4, name: 'Otro' }, sold.find(p => p.slug === K.slug)!), { name: 'Otro' })
  assert.throws(() => applyChanges(all, [{ slug: K.slug, remove: true, was: {}, set: {} }], cs, s => s === K.slug), /TIENE_HISTORIAL/); assert.throws(() => applyChanges(all, [c, c], cs, none), /REPETIDO/)
  assert.deepEqual(applyChanges(applyChanges(all, [c], cs, none), inverse([c]), cs, none).map(p => p.stock), all.map(p => p.stock))
})
test('identificador estable y sin duplicados involuntarios', () => {
  const twin = mk({ slug: '', brand: 'LATTAFA', name: ' khamrah ' }); assert.equal(duplicateOf(twin, all)?.slug, K.slug); assert.equal(duplicateOf({ ...twin, ml: 10, concentration: 'EDP' }, all), undefined); assert.equal(newSlug({ ...twin, ml: 10, concentration: 'EDP' }, all), 'lattafa-khamrah-edp-10ml')
  const next = applyChanges(all, [diff(K, { ...K, name: 'Khamrah Editado' })!], cs, none).find(p => p.slug === K.slug)!; assert.equal(next.name, 'Khamrah Editado'); assert.equal(next.import_key, K.import_key)
  assert.throws(() => applyChanges(all, [creation({ ...twin, slug: 'otro-slug', import_key: 'otro-slug', name: 'khamrah' })], cs, none), /DUPLICADO/)
})
const H = ['Producto', 'Precio minorista', 'Precio mayorista', 'Stock']
test('importador: errores por fila, repetidos y cambios a la vista', () => {
  const r = plan(parseRows([H, ['Lattafa Khamrah', 64000, '', 3], ['', 7000, '', ''], ['Afnan 9PM', 1, '', -2], ['Lattafa Yara Moi', 'abc', '', ''], ['Marca Nueva', 5000, 9000, ''], ['Marca Dos', 5000, 4000, 1.5], ['Marca Tres', 5000, 4000, '']]), all, cats)
  assert.deepEqual(r.update.map(x => [x.p.slug, x.line, x.fields]), [[K.slug, 2, [{ k: 'price_retail', a: 63000, b: 64000 }, { k: 'stock', a: null, b: 3 }]]]); assert.deepEqual(r.create.map(x => [x.p.name, x.p.active]), [['Marca Tres', false]]); assert.deepEqual(r.omitted, [3, 4, 5, 6, 7]); assert.match(r.issues.join('\n'), /Fila 3, sin nombre: falta el nombre/); assert.match(r.issues.join('\n'), /Fila 4, Afnan 9PM: "-2" no es un valor válido para stock/)
  const twice = plan(parseRows([H, ['Lattafa Khamrah', 64000, '', ''], ['Lattafa Khamrah 100ml', 65000, '', '']]), all, cats); assert.equal(twice.update.length, 0); assert.match(twice.issues[0], /Filas 2 y 3.*datos distintos/)
  const eq = plan(parseRows([H, ['Lattafa Khamrah', 64000, '', ''], ['Lattafa Khamrah', 64000, '', '']]), all, cats); assert.deepEqual([eq.update.length, eq.omitted], [0, [2, 3]], 'ni siquiera las idénticas se eligen solas')
  const half = plan(parseRows([H, ['Lattafa Khamrah', 64000, '', ''], ['Lattafa Khamrah', 'x', '', '']]), all, cats); assert.deepEqual([half.update.length, half.omitted], [0, [2, 3]], 'la fila buena no desaparece sin aviso')
  const odd = plan(parseRows([H, ['Lattafa Khamrah', 0, '', 2], ['Afnan 9PM', 20000, 15000, '']]), all, cats).notes.join('\n'); assert.match(odd, /Khamrah: un precio en 0 no se usa/); assert.match(odd, /9PM: el precio minorista baja \d+ %.*precio de venta/)
  assert.equal(plan(parseRows([H, ['Lattafa Khamrah', 63000, 53550, '']]), all, cats).unchanged, 1)
})
test('importador: las columnas privadas no se leen ni se pueden elegir', () => {
  const rows = [['Producto', 'Costo USD', 'Ganancia', 'Proveedor', 'Teléfono cliente', 'PVP'], ['Lattafa Khamrah', 7.77, 888, 'Secreto', '11 5555 5555', 64000]], h = readHeader(rows)
  assert.deepEqual(h.cols.map(c => c.locked), [false, true, true, true, true, false]); assert.doesNotMatch(JSON.stringify(h), /7\.77|888|Secreto|5555/)
  h.cols[5].key = 'retail'; h.cols[1].key = 'stock'; const p = parseRows(rows, h); assert.deepEqual(p, [{ line: 2, name: 'Lattafa Khamrah', retail: 64000 }])
  h.cols[1].locked = false; h.cols[1].key = 'retail'; assert.throws(() => parseRows(rows, h), /mismo dato/); assert.throws(() => parseRows([['a', 'b'], ['1', '2']]), /PRODUCTO/); assert.equal(readHeader([['constructor', '__proto__'], ['a', 'b']]).cols.every(c => !c.key), true)
})
test('una oferta importada necesita confirmación', () => { const rows = parseRows([['Producto', 'Oferta'], ['Lattafa Khamrah', 60000]]); const a = plan(rows, all, cats), b = plan(rows, all, cats, true); assert.equal(a.offers, true); assert.equal(a.update[0].p.offer_ok, false); assert.throws(() => applyChanges(all, [a.update[0].change], cs, none)); assert.equal(b.update[0].p.offer_ok, true); applyChanges(all, [b.update[0].change], cs, none) })
test('la planilla exportada vuelve a entrar sin cambios y no ejecuta fórmulas', () => {
  const r = plan(parseRows(parseCsv(toCsv(all))), all, cats); assert.deepEqual([r.update.length, r.create.length, r.issues, r.unchanged], [0, 0, [], all.length])
  const evil = mk({ brand: '=HYPERLINK("x")', name: 'a;b' }), csv = toCsv([evil]); assert.doesNotMatch(csv, /(^|;|")=HYP/m); assert.equal(parseRows(parseCsv(csv))[0].brand, '=HYPERLINK("x")')
})
test('el respaldo recupera precios, respeta el stock y rechaza archivos ajenos', () => {
  const text = toBackup(all, '2026-01-01'), now = all.map(p => p.slug === K.slug ? { ...p, price_retail: 99000, stock: 3 } : p); assert.doesNotMatch(text, /costo|customer|cliente/i)
  assert.deepEqual(fromBackup(text, now, cats, false).map(c => c.set), [{ price_retail: 63000 }]); assert.deepEqual(fromBackup(text, now, cats, true).map(c => c.set), [{ price_retail: 63000, stock: null }]); assert.equal(fromBackup(text, now.filter(p => p.slug !== K.slug), cats, false)[0].isNew, true)
  for (const t of ['x', '{}', '[]', 'null', '{"app":"muri","tipo":"productos","version":1,"productos":[null]}', '{"app":"muri","tipo":"productos","version":1,"productos":[{"slug":"../x"}]}', '{"app":"muri","tipo":"productos","version":1,"productos":[{"slug":"lattafa-khamrah","brand":5}]}', text.replace('63000', '-1')]) assert.throws(() => fromBackup(t, now, cats, false), Error, t.slice(0, 60))
})
test('la versión real no se compila a medias ni con una clave secreta', () => {
  const u = 'https://abc.supabase.co', jwt = (role: string) => `x.${btoa(JSON.stringify({ role }))}.y`, e = (url: string, key: string, real = true, x = {}) => configError({ VITE_MURI_ETAPA: 'prueba', VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, ...x }, real)
  assert.equal(e(u, 'sb_publishable_1'), ''); assert.equal(e(u, jwt('anon')), ''); assert.equal(e('', '', false), ''); assert.match(e('', ''), /Faltan/); assert.match(e(u, '', false), /Falta VITE/); assert.match(e('', 'k', false), /Falta VITE/); assert.match(e('http://abc.supabase.co', 'k'), /https/); assert.match(e('https://malo.example', 'k'), /dirección/)
  assert.match(e(u, 'sb_secret_1'), /secreta/); assert.match(e(u, jwt('service_role')), /secreta/); for (const VITE_MURI_ETAPA of [undefined, '', 'staging', 'Produccion']) assert.match(e(u, 'k', false, { VITE_MURI_ETAPA }), /VITE_MURI_ETAPA/); assert.equal(e(u, 'k', true, { VITE_MURI_ETAPA: 'produccion' }), ''); assert.match(e(u, 'k', true, { VITE_SERVICE_ROLE: 'x' }), /a la vista/)
})
test('el contenido no admite enlaces ni imágenes peligrosos', () => {
  const b = CONTENT.banners[0]; for (const to of ['javascript:alert(1)', '//malo.example', 'https://malo.example', '/\\malo.example', '']) assert.match(contentError('banners', [{ ...b, buttons: [{ label: 'x', to }] }]), /enlace interno/)
  assert.match(contentError('banners', [{ ...b, image: 'https://malo.example/x.png' }]), /imagen/); assert.match(contentError('home', { ...CONTENT.home, founder_photo: 'javascript:1' }), /imagen/); assert.match(contentError('faqs', [{ q: 'a', a: '' }]), /respuesta/)
})
test('el nombre no puede disfrazar el mensaje', () => assert.equal(cleanInfo({ name: 'Ana\u202e\u200b\n\nTotal: $1', delivery: 'retiro', place: '', province: '', zip: '', ship_to: '' }).name, 'Ana Total: $1'))
test('la planilla entra con sus centavos y vuelve a salir igual', () => {
  const r = plan(parseRows([H, ['Lattafa Khamrah', 63000.4, '53.550,25', ''], ['Afnan 9PM', 70000.625, 49087.1 + 1e-10, '']]), all, cats); assert.deepEqual(r.update.map(x => [x.p.price_retail, x.p.price_wholesale]), [[63000.4, 53550.25], [70000.63, 49087.1]]); assert.match(r.notes[0], /^Un precio tiene fracciones de centavo.*70\.000,625 pasa a \$70\.000,63/)
  const list = applyChanges(all, r.update.map(x => x.change), cs, none), csv = toCsv(list); assert.match(csv, /;63000,40;53550,25;/); const b = plan(parseRows(parseCsv(csv)), list, cats); assert.deepEqual([b.update.length, b.notes.length, b.unchanged], [0, 0, all.length])
})
const pics = await import('../src/lib/photos.ts'), slugs = all.map(p => p.slug)
test('una foto se asigna solo si el archivo se llama exactamente como el perfume', () => {
  assert.deepEqual(['lattafa-khamrah.jpg', 'Lattafa-Khamrah-3.PNG', 'afnan-9pm.webp'].map(f => pics.matchFile(f, slugs)), [{ slug: K.slug, n: 1 }, { slug: K.slug, n: 3 }, { slug: 'afnan-9pm', n: 1 }])
  for (const f of ['khamrah.jpg', 'lattafa khamrah.jpg', 'lattafa-khamrah-9.jpg', 'lattafa-khamrah (1).jpg', 'IMG_0001.jpg', 'lattafa-khamrah-frente.jpg', '../lattafa-khamrah.jpg']) assert.equal(pics.matchFile(f, slugs), null, f)
  assert.deepEqual([...pics.repeated([{ id: 'a', hash: '1' }, { id: 'b', hash: '2' }, { id: 'c', hash: '1' }])], [['c', 'a']])
})
test('la carga de fotos reemplaza o suma, respeta el máximo y se puede deshacer', () => {
  const u = (i: number) => `img/real-${i}.webp`, old = all.map(p => p.slug === K.slug ? { ...p, images: [u(1)], photo_real: true } : p.slug === 'afnan-9pm' ? { ...p, images: [u(9)], photo_real: false } : p)
  const set = (add: boolean) => pics.photoChanges([{ slug: K.slug, n: 2, url: u(3) }, { slug: K.slug, n: 1, url: u(2) }, { slug: 'afnan-9pm', n: 1, url: u(4) }], old, add).map(c => c.set.images); assert.deepEqual(set(false), [[u(2), u(3)], [u(4)]]); assert.deepEqual(set(true), [[u(1), u(2), u(3)], [u(4)]], 'lo que estaba sin confirmar no se suma')
  assert.throws(() => pics.photoChanges(Array.from({ length: 8 }, (_, i) => ({ slug: K.slug, n: 1, url: u(i) })), old, true), /entran hasta 8/); assert.throws(() => pics.photoChanges([{ slug: 'x', n: 1, url: u(1) }], old, true), /INEXISTENTE/)
  const ch = pics.photoChanges([{ slug: K.slug, n: 1, url: u(2) }], old, false), after = applyChanges(old, ch, cs, none), back = applyChanges(after, undoable(ch, after).changes, cs, none); assert.deepEqual(back.find(p => p.slug === K.slug)!.images, [u(1)]); assert.match(pics.pendingCsv([K]), /Lattafa Khamrah;.*;lattafa-khamrah\.jpg/)
})
test('deshacer no pisa lo que cambió después de importar', () => {
  const nu = creation(mk({ slug: 'marca-nueva', import_key: 'marca-nueva', name: 'Nueva', price_retail: 100 })), done = [diff(K, { ...K, price_retail: 64000, stock: 9 })!, nu], after = applyChanges(all, done, cs, none), sold = after.map(p => p.slug === K.slug ? { ...p, stock: 7 } : p)
  const u = undoable(done, sold); assert.deepEqual(u.changes, [{ slug: K.slug, was: { price_retail: 64000 }, set: { price_retail: 63000 } }, { slug: 'marca-nueva', remove: true, was: nu.set, set: {} }]); assert.match(u.skipped.join(), /Khamrah: un dato cambió después/); const end = applyChanges(sold, u.changes, cs, none); assert.deepEqual([end.length, end.find(p => p.slug === K.slug)!.stock], [all.length, 7])
  const kept = after.map(p => p.slug === 'marca-nueva' ? { ...p, price_retail: 200 } : p); assert.match(undoable(done, kept).skipped.join(), /no se elimina/); assert.throws(() => applyChanges(kept, inverse([nu]), cs, none), /CAMBIO_MIENTRAS/)
})
test('las planillas para completar no cambian nada vacías y cargan solo lo que se escribe', () => {
  const s = stockSheet(all), pr = priceSheet(all); assert.doesNotMatch(s + pr, /cost|ganancia|proveedor/i); assert.equal(parseCsv(s).length, 74); assert.equal(parseCsv(pr).length, 8)
  for (const t of [s, pr]) { const r = plan(parseRows(parseCsv(t)), all, cats); assert.deepEqual([r.update.length, r.create.length, r.omitted.length], [0, 0, 0]) }
  const r = plan(parseRows(parseCsv(s.replace(/(lattafa-khamrah;[^\r]*;)/, '$17').replace(/(afnan-9pm;[^\r]*;)/, '$10'))), all, cats); assert.deepEqual(Object.fromEntries(r.update.map(x => [x.p.slug, x.change.set])), { 'lattafa-khamrah': { stock: 7 }, 'afnan-9pm': { stock: 0 } })
})
