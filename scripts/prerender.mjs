// Después de compilar: una página HTML por perfume con título, descripción y datos estructurados, más sitemap y robots.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const env = process.env, url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY, live = !!(url && key), site = (env.SITE_URL ?? env.URL ?? '').replace(/\/$/, '')
// Nada se ofrece a los buscadores salvo que producción lo pida expresamente. Así, un sitio de prueba no se indexa por olvido.
const out = env.MURI_OUT ?? 'dist', stage = live ? env.VITE_MURI_ETAPA : 'demostracion', index = live && env.MURI_INDEX === '1'
if (index && stage !== 'produccion') throw new Error('MURI_INDEX=1 solo va con VITE_MURI_ETAPA=produccion: un sitio de prueba nunca se ofrece a los buscadores.')
const list = live ? await fetch(`${url}/rest/v1/products?select=*&active=eq.true&limit=1000`, { headers: { apikey: key } }).then(r => { if (!r.ok) throw new Error('Supabase respondió ' + r.status); return r.json() }) : JSON.parse(await readFile('src/data/catalogo.json', 'utf8'))
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), abs = u => /^https?:/.test(u) ? u : `${site}/${u}`
const base = (await readFile(`${out}/index.html`, 'utf8')).replaceAll('"./', '"/').replace(/<meta name="claude:search"[^>]*>\n?/, '').replace('</head>', `<meta name="muri-etapa" content="${esc(stage)}">\n${index ? '' : '<meta name="robots" content="noindex">\n'}</head>`)
const page = (path, t, d, extra = '') => { const html = base.replace(/<title>.*?<\/title>/, () => `<title>${esc(t)}</title>`).replace(/(name="description" content=")[^"]*/, (_, a) => a + esc(d)).replace(/(og:title" content=")[^"]*/, (_, a) => a + esc(t)).replace(/(og:description" content=")[^"]*/, (_, a) => a + esc(d)).replace('</head>', () => `${site ? `<link rel="canonical" href="${esc(site + path)}">\n<meta property="og:url" content="${esc(site + path)}">\n` : ''}${extra}</head>`); return mkdir(`${out}${path}`, { recursive: true }).then(() => writeFile(`${out}${path}/index.html`, html)) }
await page('', 'MURI Perfumería', 'Perfumes árabes y de diseñador originales. Precio mayorista desde 3 unidades combinando los que quieras. Envíos nacionales a cotizar.', site ? `<meta property="og:image" content="${esc(site)}/img/hero-1.webp">\n` : '')
await page('/catalogo', 'Catálogo de perfumes | MURI Perfumería', 'Perfumes árabes y de diseñador originales, con precio mayorista desde 3 unidades combinadas.')
// Las direcciones inexistentes responden 404 de verdad, con la misma tienda adentro.
await writeFile(`${out}/404.html`, base.replace(/<title>.*?<\/title>/, '<title>No encontramos esa página | MURI Perfumería</title>').replace('</head>', index ? '<meta name="robots" content="noindex">\n</head>' : '</head>'))
for (const p of list) {
  const t = `${p.brand} ${p.name}`, d = p.description ?? `${t}, original. Precio mayorista desde 3 perfumes combinados. Envíos nacionales a cotizar.`
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: t, description: d, brand: { '@type': 'Brand', name: p.brand }, ...(p.photo_real && p.images.length ? { image: p.images.map(abs) } : {}), ...(p.price_retail ? { offers: { '@type': 'Offer', priceCurrency: 'ARS', price: p.offer_price ?? p.price_retail, ...(p.stock == null ? {} : { availability: `https://schema.org/${p.stock ? 'InStock' : 'OutOfStock'}` }) } } : {}) }
  await page(`/producto/${p.slug}`, `${t} | MURI Perfumería`, d, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n${p.photo_real && p.images[0] && (site || /^https?:/.test(p.images[0])) ? `<meta property="og:image" content="${esc(abs(p.images[0]))}">\n` : ''}`)
}
await writeFile(`${out}/robots.txt`, index ? `User-agent: *\nDisallow: /admin\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}` : '# Este sitio no se indexa: lo dice cada página (noindex). No se bloquea el paso para que los buscadores puedan leerlo.\nUser-agent: *\nAllow: /\n')
if (!index) await writeFile(`${out}/_headers`, '/*\n  X-Robots-Tag: noindex, nofollow\n')
if (site && index) await writeFile(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/catalogo', ...list.map(p => `/producto/${p.slug}`)].map(u => `<url><loc>${esc(site + u)}</loc></url>`).join('')}</urlset>`)
console.log(`${list.length} fichas prerenderizadas (${live ? 'Supabase' : 'demostración'}, ${index ? 'indexable' : 'sin indexar'})`)
