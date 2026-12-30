// Después de compilar: una página HTML por perfume con título, descripción y datos estructurados, más sitemap y robots.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { CATALOG, HOME, MISSING, categoryMeta, productLd, productMeta } from '../src/lib/seo.ts'
const env = process.env, url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY, live = !!(url && key)
// Nada se ofrece a los buscadores salvo que producción lo pida expresamente. Así, un sitio de prueba no se indexa por olvido.
const out = env.MURI_OUT ?? 'dist', stage = live ? env.VITE_MURI_ETAPA : 'demostracion', index = live && env.MURI_INDEX === '1'
if (index && stage !== 'produccion') throw new Error('MURI_INDEX=1 solo va con VITE_MURI_ETAPA=produccion: un sitio de prueba nunca se ofrece a los buscadores.')
// Direcciones canónicas y mapa del sitio, solo con el dominio definitivo escrito a mano: la dirección provisoria de Netlify no sirve.
const site = index ? (env.SITE_URL ?? '').replace(/\/$/, '') : ''
if (index && !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site)) throw new Error('MURI_INDEX=1 necesita SITE_URL con el dominio definitivo, por ejemplo https://midominio.com.ar')
const list = live ? await fetch(`${url}/rest/v1/products?select=*&active=eq.true&limit=1000`, { headers: { apikey: key } }).then(r => { if (!r.ok) throw new Error('Supabase respondió ' + r.status); return r.json() }) : JSON.parse(await readFile('src/data/catalogo.json', 'utf8'))
const cats = (live ? await fetch(`${url}/rest/v1/categories?select=slug,name&order=position`, { headers: { apikey: key } }).then(r => { if (!r.ok) throw new Error('Supabase respondió ' + r.status); return r.json() }) : [{ slug: 'arabes', name: 'Perfumes árabes' }, { slug: 'disenador', name: 'Perfumes de diseñador' }]).filter(c => list.some(p => p.category === c.slug))
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), abs = u => /^https?:/.test(u) ? u : `${site}/${u}`
const base = (await readFile(`${out}/index.html`, 'utf8')).replaceAll('"./', '"/').replace(/<meta name="claude:search"[^>]*>\n?/, '').replace('</head>', `<meta name="muri-etapa" content="${esc(stage)}">\n${index ? '' : '<meta name="robots" content="noindex">\n'}</head>`)
const page = ({ title: t, description: d, path: at }, extra = '') => { const path = at === '/' ? '' : at; const html = base.replace(/<title>.*?<\/title>/, () => `<title>${esc(t)}</title>`).replace(/(name="description" content=")[^"]*/, (_, a) => a + esc(d)).replace(/(og:title" content=")[^"]*/, (_, a) => a + esc(t)).replace(/(og:description" content=")[^"]*/, (_, a) => a + esc(d)).replace('</head>', () => `${site ? `<link rel="canonical" href="${esc(site + at)}">\n<meta property="og:url" content="${esc(site + at)}">\n` : ''}${extra}</head>`); return mkdir(`${out}${path}`, { recursive: true }).then(() => writeFile(`${out}${path}/index.html`, html)) }
await page(HOME, site ? `<meta property="og:image" content="${esc(site)}/img/hero-1.webp">\n` : '')
await page(CATALOG); for (const c of cats) await page(categoryMeta(c))
// Las direcciones inexistentes responden 404 de verdad, con la misma tienda adentro.
await writeFile(`${out}/404.html`, base.replace(/<title>.*?<\/title>/, `<title>${esc(MISSING.title)}</title>`).replace('</head>', index ? '<meta name="robots" content="noindex">\n</head>' : '</head>'))
for (const p of list) {
  // Sin precio ni disponibilidad: el archivo queda fijo y ellos cambian. La ficha los agrega al abrirse.
  await page(productMeta(p), `<script type="application/ld+json">${JSON.stringify(productLd(p, site, false)).replace(/</g, '\\u003c')}</script>\n${p.photo_real && !p.photo_ai && p.images[0] && (site || /^https?:/.test(p.images[0])) ? `<meta property="og:image" content="${esc(abs(p.images[0]))}">\n` : ''}`)
}
await writeFile(`${out}/robots.txt`, index ? `User-agent: *\nDisallow: /admin\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}` : '# Este sitio no se indexa: lo dice cada página (noindex). No se bloquea el paso para que los buscadores puedan leerlo.\nUser-agent: *\nAllow: /\n')
if (!index) await writeFile(`${out}/_headers`, '/*\n  X-Robots-Tag: noindex, nofollow\n')
if (site && index) await writeFile(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/catalogo', ...cats.map(c => categoryMeta(c).path), ...list.map(p => `/producto/${p.slug}`)].map(u => `<url><loc>${esc(site + u)}</loc></url>`).join('')}</urlset>`)
console.log(`${list.length} fichas prerenderizadas (${live ? 'Supabase' : 'demostración'}, ${index ? 'indexable' : 'sin indexar'})`)
