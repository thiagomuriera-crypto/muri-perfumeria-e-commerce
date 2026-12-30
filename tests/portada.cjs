// Encabezado, banners y beneficios. Uso: servidor en http://localhost:4173 y luego  node tests/portada.cjs
const { CONTENT } = require('../src/data/contenido.ts'), { seed, NEWS } = require('./demo.cjs')
const { chromium } = require('playwright'), assert = require('assert/strict'), U = 'http://localhost:4173', ok = t => console.log('ok', t)
const open = async (b, w, h, o = {}) => { const m = w < 760, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: m, isMobile: m, ...o }), p = (await seed(c, { news: NEWS }), await c.newPage()); p.setDefaultTimeout(8000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(U); await p.waitForSelector('.hero'); return p }
const idx = p => p.evaluate(() => [...document.querySelectorAll('.slide')].findIndex(x => x.classList.contains('on')))
async function layout(b, w, h) {
  const p = await open(b, w, h, { reducedMotion: 'reduce' }); let height
  for (let i = 0; i < 3; i++) {
    await p.evaluate(k => document.querySelectorAll('.pip')[k].click(), i); await p.waitForFunction(k => document.querySelectorAll('.slide')[k].classList.contains('on'), i); await p.waitForTimeout(80)
    const r = await p.evaluate(() => { const s = document.querySelector('.slide.on'), q = (x, e = document) => e.querySelector(x).getBoundingClientRect(); const btn = q('.btn', s); return { y: scrollY, btn: btn.bottom, hero: q('.hero').height, head: q('.header').bottom, bar: q('.topbar').height, demo: q('.demo').height, x: document.documentElement.scrollWidth - innerWidth, text: s.querySelector('.hero-text').getBoundingClientRect().top - q('.hero').top, clip: [...s.querySelectorAll('.btn,h1,h2')].some(e => e.scrollWidth > e.clientWidth + 1), nav: q('.hero-nav').top - btn.bottom } })
    assert.equal(r.y, 0, 'cambiar de banner no mueve la página'); assert.ok(r.btn < h, `banner ${i + 1} a ${w}px: botón a ${r.btn} de ${h}`); assert.ok(r.x <= 0 && !r.clip && r.text >= 0, `banner ${i + 1} a ${w}px: ${JSON.stringify(r)}`)
    if (w > 760) assert.ok(r.nav >= -1, `banner ${i + 1} a ${w}px: controles sobre el botón (${r.nav})`)
    assert.ok(await p.evaluate(() => { const e = document.querySelector('.slide.on .hero-illus'); e.scrollIntoView({ block: 'center' }); const s = e.closest('.slide'), was = s.inert; s.inert = false; const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.left + 5, q.top + q.height / 2); s.inert = was; scrollTo(0, 0); return t === e }), `banner ${i + 1} a ${w}px: aviso de imagen ilustrativa tapado`)
    height ??= r.hero; assert.equal(r.hero, height, 'los tres banners miden lo mismo'); assert.ok(r.bar <= 33 && r.demo <= 33 && (w > 760 || r.head <= 112), `alturas a ${w}px: ${JSON.stringify(r)}`)
  }
  assert.deepEqual(p.errs, []); ok(`${w}px: botón visible sin bajar, sin desborde ni saltos (banner de ${Math.round(height)}px)`)
}
async function swipe(b) {
  const p = await open(b, 390, 700), s = await p.context().newCDPSession(p), y = 400, t = (type, x) => s.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] })
  await t('touchStart', 330); for (let x = 300; x >= 60; x -= 30) await t('touchMove', x); await t('touchEnd'); await p.waitForTimeout(900)
  assert.equal(await idx(p), 1); assert.equal(await p.evaluate(() => scrollY), 0); assert.equal(await p.locator('[aria-label="Reanudar los banners"]').count(), 1); await p.waitForTimeout(7600); assert.equal(await idx(p), 1); ok('se desliza con el dedo y después no se mueve solo')
}
async function auto(b) {
  const p = await open(b, 390, 700); await p.waitForTimeout(7900); assert.equal(await idx(p), 1); const a = await p.innerText('.topbar .on'); await p.evaluate(() => scrollTo(0, 1500)); const y = await p.evaluate(() => scrollY); await p.waitForTimeout(7600)
  assert.equal(await p.evaluate(() => scrollY), y); assert.equal(await idx(p), 1); assert.notEqual(await p.innerText('.topbar .on'), a); ok('avanza solo a la vista, sin mover la página; la franja rota')
}
async function links(b) {
  const p = await open(b, 1440, 900, { reducedMotion: 'reduce' }), go = async (s, re) => { await p.goto(U); await p.waitForSelector('.hero'); await s(); await p.waitForURL(re) }
  await go(() => p.click('.slide.s0 .btn >> nth=0'), /\/catalogo$/); await go(() => p.click('.header nav >> text=Catálogo'), /\/catalogo$/)
  await go(async () => { await p.locator('.pip').nth(2).click(); await p.click('.slide.s2 .btn') }, /ver=nuevos/); await go(() => p.click('.header .nav-may'), /#mayorista/); await p.waitForTimeout(2000)
  const top = await p.evaluate(() => document.querySelector('#mayorista').getBoundingClientRect().top); assert.ok(top > 0 && top < 200, `mayorista a ${top}`)
  await p.goto(U + '/producto/lattafa-khamrah'); await p.click('.buy-row .btn'); await p.waitForSelector('.cart-btn b'); await p.evaluate(() => scrollTo(0, 600)); await p.waitForTimeout(400); const c = await p.locator('.cart-btn b').boundingBox(); assert.ok(c.y >= 0 && c.y < 62); ok('enlaces, acceso mayorista y contador visible al bajar')
}
// Recorre páginas enteras y verifica que nada con texto o control pase por debajo del botón flotante.
async function float(b, w, h) {
  const p = await open(b, w, h, { reducedMotion: 'reduce' })
  for (const u of ['/', '/catalogo', '/producto/lattafa-khamrah']) {
    await p.goto(U + u); await p.waitForSelector('main h1'); const r = await p.evaluate(() => { const f = document.querySelector('.wa-float'), head = document.querySelector('.wa-head'), shown = f.checkVisibility(); if (!shown) return { shown, head: head.checkVisibility(), bad: [] }
      const q = f.getBoundingClientRect(), bad = new Set(); const w = document.createTreeWalker(document.querySelector('#root'), NodeFilter.SHOW_TEXT), rg = document.createRange(), hit = (r, t) => { if (r.width > 1 && r.right > q.left && r.left < q.right && r.left < innerWidth) bad.add(t) }
      while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.data.trim() || e.closest('.sr,.wa-float,.slide,.rail,.topbar,dialog,.toasts') || !e.checkVisibility()) continue; rg.selectNodeContents(n); hit(rg.getBoundingClientRect(), n.data.slice(0, 40)) }
      for (const e of document.querySelectorAll('button,input,select')) if (!e.closest('.slide,.rail,dialog') && e.checkVisibility()) hit(e.getBoundingClientRect(), e.getAttribute('aria-label') || e.textContent); return { shown, bad: [...bad] } })
    assert.deepEqual(r.bad, [], `${u} a ${w}px`); assert.equal(r.shown, w >= 1280); if (!r.shown) assert.ok(r.head) }
  ok(`${w}px: WhatsApp ${w >= 1280 ? 'flotante en el margen, sin tapar nada' : 'en el encabezado, sin botón flotante'}`)
}
// El banner mayorista muestra otro juego de perfumes en cada visita, y no cambia al navegar dentro de la misma.
async function rota(b) {
  const more = ['1', '3'].map(n => ({ image: `img/hero-${n}.webp`, image_mobile: `img/hero-${n}-m.webp` })), banners = CONTENT.banners.map((x, i) => i === 1 ? { ...x, more } : x)
  for (const [w, end] of [[1440, ''], [390, '-m']]) {
    const c = await b.newContext({ viewport: { width: w, height: 800 }, reducedMotion: 'reduce' }); await seed(c, { banners, home: { cat_images: [{ slug: 'arabes', image: 'img/hero-1.webp' }, { slug: 'arabes', image: 'img/hero-3.webp', ai: true }] } }); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message))
    const now = async () => { await p.locator('.pip').nth(1).click(); const i = p.locator('.slide.s1 img'); await p.waitForFunction(() => document.querySelector('.slide.s1 img').currentSrc); return i.evaluate(e => e.currentSrc.split('/').pop()) }, seen = [], cat = []
    for (let n = 0; n < 4; n++) { await p.goto(U); await p.waitForSelector('.hero'); seen.push(await now()); cat.push(await p.evaluate(() => [...document.querySelectorAll('.cat')].map(e => `${e.querySelector('img').src.split('/').pop()} ${!!e.querySelector('.cat-illus')}`).join())) }
    assert.deepEqual(cat, [0, 1, 0, 1].map(k => `hero-${k ? 3 : 1}.webp ${!!k},cat-disenador.webp true`)); assert.deepEqual(seen, ['2', '1', '3', '2'].map(n => `hero-${n}${end}.webp`)); await p.evaluate(() => { history.pushState({}, '', '/catalogo'); dispatchEvent(new PopStateEvent('popstate')) }); await p.waitForSelector('main h1'); await p.goBack(); await p.waitForSelector('.hero'); assert.equal(await now(), seen[3]); assert.deepEqual(errs, []); await c.close() }
  ok('los banners y las categorías rotan en cada visita y quedan quietos dentro de la misma')
}
;(async () => { const b = await chromium.launch(); const r = await Promise.allSettled([layout(b, 320, 568), layout(b, 360, 640), layout(b, 390, 664), layout(b, 820, 1000), layout(b, 1024, 768), layout(b, 1200, 800), layout(b, 1440, 900), layout(b, 1920, 1000), swipe(b), auto(b), links(b), rota(b), float(b, 390, 664), float(b, 1300, 800), float(b, 1440, 900), float(b, 1920, 1000)]); const bad = r.filter(x => x.reason); bad.forEach(x => console.error('FALLA', x.reason.message)); await b.close(); process.exit(bad.length ? 1 : 0) })()
