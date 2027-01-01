// Portada animada. Necesita su propia compilación, con frascos de prueba (la prueba los dibuja, no usa fotos reales):
//   MURI_CATALOGO=tests/datos/catalogo.json MURI_FRASCOS=tests/datos/frascos.json npx vite build --outDir dist-escenas && node tests/escenas.cjs
const { seed } = require('./demo.cjs'), { serve } = require('./servidor.cjs'), { chromium } = require('playwright'), assert = require('assert/strict'), fs = require('fs')
const all = require('./datos/catalogo.json'), { ESCENAS } = require('../src/data/escenas.ts'), ok = t => console.log('ok', t); let U
const LIST = ESCENAS.map(e => all.find(p => p.slug === e.slug)).filter(p => p.price_retail != null), money = s => Number(s.replace(/[^\d,]/g, '').replace(',', '.'))
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="800"><rect width="300" height="800" rx="40" fill="#b78057"/></svg>'
async function open(b, w, h, o = {}) {
  const m = w < 760, c = await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, ...o }); await seed(c); if (o.edit) await c.addInitScript(o.edit); const p = await c.newPage(); p.setDefaultTimeout(8000); p.errs = []; p.reqs = []
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', e => e.type() === 'error' && p.errs.push(e.text())); p.on('request', r => p.reqs.push(r.url()))
  await c.route('**/img/frascos/*', r => r.fulfill({ contentType: 'image/svg+xml', body: SVG })); await p.goto(U); await p.waitForSelector('.cine'); return p
}
const name = p => p.innerText('.c-esc.on h2'), is = (p, k) => p.waitForFunction(n => document.querySelector('.c-esc.on h2')?.innerText === n, LIST[k].name), fixed = { reducedMotion: 'reduce' }
async function data(b) {
  const p = await open(b, 1280, 800, fixed); assert.equal(await p.locator('.pip').count(), LIST.length); assert.ok(LIST.length === ESCENAS.length - 1, 'el perfume sin precio de los datos de prueba no aparece')
  for (let k = 0; k < LIST.length; k++) { await p.locator('.cine .pip').nth(k).click(); await is(p, k); const t = await p.innerText('.c-esc.on .price'); assert.equal(money(t), LIST[k].price_retail); assert.ok((await p.innerText('.c-esc.on .brand')).startsWith(LIST[k].brand)); assert.equal(await p.locator('h1').count(), 1); assert.equal(await p.locator('.c-esc.out').evaluateAll(l => l.filter(e => getComputedStyle(e).visibility !== 'hidden').length), 0) }
  ok('nombre, marca y precio salen del catálogo; sin precio no hay escena')
  await p.locator('.cine .pip').nth(0).click(); await is(p, 0); await p.click('.c-esc.on .btn >> text=Agregar'); await p.click('.c-esc.on .qty button >> nth=1'); await p.click('.c-esc.on .qty button >> nth=1'); await p.waitForFunction(() => document.querySelector('.cart-btn b')?.innerText === '3')
  await p.waitForTimeout(900); const now = await p.innerText('.c-esc.on .price'); assert.equal(money(now.match(/\$\s?[\d.,]+/)[0]), LIST[0].price_wholesale, now); ok('agrega al carrito real y con 3 perfumes muestra el precio mayorista')
  await p.click('.c-esc.on h2 a'); await p.waitForURL('**/producto/' + LIST[0].slug); assert.deepEqual(p.errs, []); ok('el nombre lleva a la ficha')
}
async function soldOut(b) {
  const p = await open(b, 1280, 800, { ...fixed, edit: `(()=>{const k='muri-demo-3',d=JSON.parse(localStorage.getItem(k));(d.products||[]).forEach(x=>{if(x.slug==='${LIST[0].slug}')x.stock=0});localStorage.setItem(k,JSON.stringify(d))})()` })
  assert.equal(await p.locator('.pip').count(), LIST.length - 1); assert.equal(await name(p), LIST[1].name); ok('un perfume sin stock sale solo de la portada')
}
async function timing(b) {
  const p = await open(b, 1280, 800); await p.mouse.move(5, 5); const t = Date.now(); await is(p, 0); await p.waitForFunction(n => document.querySelector('.c-esc.on h2')?.innerText === n, LIST[1].name, { timeout: 9500 }); const s = Date.now() - t; assert.ok(s > 5500 && s < 8500, 'cambia a los ' + s)
  assert.equal(await p.locator('.c-esc.out').count(), 1, 'la anterior sale mientras entra la nueva'); await p.waitForTimeout(1700); assert.equal(await p.locator('.c-esc.out').count(), 0); ok(`cambia sola a los ${(s / 1000).toFixed(1)} s y las dos escenas conviven en la transición`)
  await p.click('[aria-label="Pausar el cambio automático"]'); await p.mouse.move(5, 5); await p.waitForTimeout(8200); assert.equal(await name(p), LIST[1].name); ok('se pausa')
  await p.click('[aria-label="Perfume anterior"]'); await is(p, 0); await p.keyboard.press('ArrowRight'); await is(p, 1); ok('flechas en pantalla y de teclado')
  for (let i = 0; i < 5; i++) await p.click('[aria-label="Perfume siguiente"]'); await is(p, 6); await p.waitForTimeout(1700); assert.equal(await p.locator('.c-esc.on').count(), 1); assert.equal(await p.locator('.c-esc.out').count(), 0); assert.deepEqual(p.errs, []); ok('tocar rápido varias veces no traba la transición')
}
async function away(b) {
  const p = await open(b, 1280, 800); await p.mouse.move(5, 5); await p.evaluate(() => scrollTo(0, 1600)); await p.waitForSelector('.cine.quieto'); await p.waitForTimeout(8000); assert.equal(await name(p), LIST[0].name); ok('fuera de la vista no avanza ni anima')
}
async function touch(b) {
  const p = await open(b, 390, 780), s = await p.context().newCDPSession(p), t = (type, x, y) => s.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] })
  const drag = async (x0, x1, y0 = 300, y1 = 300) => { await t('touchStart', x0, y0); for (let i = 1; i <= 8; i++) await t('touchMove', x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await t('touchEnd'); await p.waitForTimeout(250) }
  await drag(320, 90); await is(p, 1); await drag(90, 320); await is(p, 0); assert.equal(await p.evaluate(() => scrollY), 0); await drag(200, 190, 600, 300); assert.ok(await p.evaluate(() => scrollY) > 100); assert.equal(await name(p), LIST[0].name); ok('se desliza con el dedo y bajar la página no cambia de perfume')
}
async function light(b) {
  const p = await open(b, 390, 780, fixed); const bottles = () => [...new Set(p.reqs.filter(u => /frascos/.test(u)))], first = bottles(); assert.equal(first.length, 1, 'al abrir baja un solo frasco: ' + first); await p.waitForTimeout(1500); const n = bottles().length; assert.ok(n <= 3, n + ' frascos')
  assert.ok(p.reqs.filter(u => /ambientes/.test(u)).every(u => /-m\.webp/.test(u))); assert.equal(await p.evaluate(() => document.querySelector('.cine').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length), 0); assert.equal(await p.locator('[aria-label="Reanudar el cambio automático"]').count(), 1); assert.equal(await p.locator('.c-esc.on .c-nota img').count(), 7); ok('carga por partes; con movimiento reducido queda quieta y completa')
}
async function sizes(b, L) {
  for (const [w, h] of L) { const p = await open(b, w, h, fixed)
    for (let k = 0; k < LIST.length; k++) { await p.locator('.cine .pip').nth(k).evaluate(e => e.click()); await is(p, k); const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), c = q('.cine'), e = '.c-esc.on '; return { over: document.documentElement.scrollWidth - innerWidth, btn: q(e + '.c-compra .btn').bottom, top: q(e + '.brand').top - c.top, nav: q('.c-nav').top - q(e + '.c-compra').bottom, name: q(e + 'h2 a').right, bottle: q(e + '.c-frasco').left, h1: q(e + 'h1').bottom - q(e + '.brand').top, leg: q('.c-leg').left - q('.c-nav').right, end: q('.c-leg').right, bot: q(e + '.c-frasco').bottom - q(e + 'h2').top } })
      const at = `${LIST[k].name} a ${w}x${h}: ${JSON.stringify(r)}`; assert.ok(r.over <= 0 && r.btn <= Math.max(h, 600) && r.top > 0 && r.nav >= -1 && r.leg >= 0 && r.end <= w && r.h1 <= 0, at); if (w > 1000 || h < 520) assert.ok(r.name < r.bottle + 20, at); else assert.ok(r.bot < 24, at) }
    assert.deepEqual(p.errs, []); await p.context().close() } ok(L.map(x => x.join('x')).join(', ') + ': sin desborde, compra a la vista, nada se pisa')
}
async function access(b) {
  const p = await open(b, 1280, 800, fixed); await p.click('.c-cred'); await p.waitForSelector('.c-dial[open] li'); assert.ok(await p.locator('.c-dial li').count() > 15); const src = process.env.AXE && fs.readFileSync(process.env.AXE, 'utf8'), axe = async () => (await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }))).violations.map(v => v.id + ' ' + v.nodes[0].target)
  if (src) { await p.evaluate(src); assert.deepEqual(await axe(), []) } await p.keyboard.press('Escape'); await p.waitForSelector('.c-dial[open]', { state: 'detached' }).catch(() => {}); if (!src) return ok('créditos de fotos (sin AXE: accesibilidad automática NO revisada)')
  for (let k = 0; k < LIST.length; k++) { await p.locator('.cine .pip').nth(k).click(); await is(p, k); assert.deepEqual(await axe(), [], LIST[k].name) } ok('créditos de fotos y revisión automática de accesibilidad en cada escena')
}
;(async () => { const s = await serve('dist-escenas'); U = s.url ?? `http://localhost:${s.address().port}`; const b = await chromium.launch(); const todas = async l => { for (const r of await Promise.allSettled(l)) if (r.status === 'rejected') { process.exitCode = 1; console.error('FALLA', r.reason.message) } }
  try { await todas([timing(b), away(b), data(b)]); await todas([soldOut(b), touch(b), light(b), access(b)]); await todas([sizes(b, [[320, 640], [360, 740], [390, 664], [390, 844]]), sizes(b, [[768, 1024], [1024, 768], [844, 390]]), sizes(b, [[1280, 720], [1440, 900], [1920, 1080]])]) } finally { await b.close(); s.close() } })().catch(e => { console.error('FALLA', e.message); process.exit(1) })
