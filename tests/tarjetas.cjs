// Categorías, marcas, tarjetas y carrusel. Uso: servidor en http://localhost:4173 y luego  node tests/tarjetas.cjs
const { chromium } = require('playwright'), assert = require('assert/strict'), U = 'http://localhost:4173', ok = t => console.log('ok', t)
const open = async (b, w, o = {}) => { const m = w < 760, c = await b.newContext({ viewport: { width: w, height: 800 }, hasTouch: m, isMobile: m, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(8000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(U); await p.waitForSelector('.cats'); return p }
/** Textos que se salen de su caja o de la tarjeta. */
const cut = p => p.evaluate(() => { const bad = [], rg = document.createRange(); for (const c of document.querySelectorAll('.card')) for (const e of c.querySelectorAll('.price,.price-note,.mini div,.avail,.btn,h3,.meta')) { if (!e.checkVisibility()) continue; rg.selectNodeContents(e); const t = rg.getBoundingClientRect(), b = (e.matches('.mini div,.btn') ? e : c.querySelector('.card-body')).getBoundingClientRect(); if (t.right > b.right - 2 || t.left < b.left) bad.push(c.querySelector('h3').textContent + ': ' + e.textContent) } return bad })
const heights = p => p.evaluate(() => [...document.querySelectorAll('#del-catalogo .card')].map(c => Math.round(c.getBoundingClientRect().height)))
async function cards(b, w) {
  const p = await open(b, w), h = await heights(p), over = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  const c = await p.evaluate(() => [...document.querySelectorAll('.cat')].map(e => { const q = e.getBoundingClientRect(), t = e.querySelector('span').getBoundingClientRect(); return { area: q.width * q.height, h: q.height, in: t.top >= q.top && t.bottom <= q.bottom, n: parseInt(e.querySelector('em').textContent) } }))
  assert.ok(c.every(x => x.in) && c[0].n > c[1].n && c[0].area > c[1].area * 1.4 && c[0].h < 420, JSON.stringify(c))
  assert.deepEqual(await cut(p), []); assert.ok(await over() <= 0)
  for (let i = 0; i < 3; i++) await p.locator('#del-catalogo .card .btn', { hasText: 'Agregar' }).first().click()
  await p.waitForSelector('.price-note.save'); await p.waitForTimeout(600); assert.deepEqual(await cut(p), []); assert.deepEqual(await heights(p), h, 'la tarjeta no cambia de alto al bajar el precio')
  const s = await p.evaluate(() => [...document.querySelectorAll('#del-catalogo .card')].map(c => { const n = x => Math.round(100 * Number((c.querySelector(x).textContent.match(/[\d.]+(,\d\d)?/) || ['0'])[0].replace(/\./g, '').replace(',', '.'))); return [n('.price .num'), n('.price s'), n('.price-note')] })); assert.ok(s.every(([a, r, d]) => r - a === d && d > 0), 'ahorro exacto')
  await p.goto(U + '/catalogo'); await p.waitForSelector('.grid .card'); while (await p.locator('.more-box .btn').count()) await p.locator('.more-box .btn').click(); assert.equal(await p.locator('.grid .card').count(), 73); assert.deepEqual(await cut(p), []); assert.ok(await over() <= 0); assert.deepEqual(p.errs, [])
  ok(`${w}px: categorías, tarjetas y las 73 del catálogo sin cortes; el alto no salta y el ahorro es exacto`)
}
async function flow(b) {
  const p = await open(b, 1440); await p.click('.brands >> text=Armaf'); await p.waitForURL(/marca=Armaf/); assert.match(await p.innerText('.cat-head p'), /^15 perfumes/)
  await p.goto(U); await p.click('.cat.lead'); await p.waitForURL(/catalogo\/arabes$/); assert.match(await p.innerText('.cat-head p'), /^70 perfumes/)
  await p.goto(U); const r = p.locator('#del-catalogo'); assert.ok(await r.locator('[aria-label=Anteriores]').isDisabled()); for (let i = 0; i < 6 && await r.locator('[aria-label=Siguientes]').isEnabled(); i++) { await r.locator('[aria-label=Siguientes]').click(); await p.waitForTimeout(150) } assert.ok(await r.locator('[aria-label=Siguientes]').isDisabled()); await r.locator('.rail-end').click(); await p.waitForURL(/\/catalogo$/); ok('marca, categoría, flechas del carrusel y acceso al catálogo')
}
async function swipe(b) {
  const p = await open(b, 390), s = await p.context().newCDPSession(p); await p.locator('#del-catalogo .rail').scrollIntoViewIfNeeded(); const q = await p.locator('#del-catalogo .card-img').first().boundingBox(), y = q.y + 60, t = (type, x) => s.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] }), top = await p.evaluate(() => scrollY)
  await t('touchStart', 340); for (let x = 310; x >= 60; x -= 25) await t('touchMove', x); await t('touchEnd'); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => document.querySelector('#del-catalogo .rail').scrollLeft) > 100); assert.equal(await p.evaluate(() => scrollY), top); assert.match(p.url(), /4173\/$/); ok('el carrusel se desliza con el dedo sin mover la página ni abrir una ficha')
}
;(async () => { const b = await chromium.launch(); const r = await Promise.allSettled([...[320, 360, 390, 820, 1100, 1440, 1920].map(w => cards(b, w)), flow(b), swipe(b)]); const bad = r.filter(x => x.reason); bad.forEach(x => console.error('FALLA', x.reason.message.slice(0, 900))); await b.close(); process.exit(bad.length ? 1 : 0) })()
