// Sirve una compilación como lo haría Netlify: archivos, reglas de netlify.toml, _headers y 404 real. Uso: node tests/servidor.cjs [carpeta] [puerto]
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib')
const T = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', txt: 'text/plain', xml: 'application/xml', jpg: 'image/jpeg', png: 'image/png' }
/** Lee solo lo que usa este proyecto de netlify.toml: redirecciones con from, to y status, y encabezados. */
function rules(toml) {
  const redirects = [], headers = []; let cur = null
  for (const raw of toml.split('\n')) { const l = raw.trim(); if (l === '[[redirects]]') redirects.push(cur = {}); else if (l === '[[headers]]') headers.push(cur = { values: {} }); else if (/^\[/.test(l) && l !== '[headers.values]') cur = null; else { const m = cur && l.match(/^([\w-]+)\s*=\s*(?:"(.*)"|(\d+))$/); if (m) { const v = m[2] ?? Number(m[3]); if (cur.values && m[1] !== 'for') cur.values[m[1]] = v; else cur[m[1]] = v } } }
  return { redirects, headers }
}
const match = (rule, p) => rule.endsWith('/*') ? p.startsWith(rule.slice(0, -1)) || p === rule.slice(0, -2) : p === rule || p === rule + '/'
/** `gate`: función de Netlify que corre antes de cada respuesta (netlify/edge-functions). */
function serve(dir, port = 0, map, gate) {
  const root = path.resolve(dir), { redirects, headers } = rules(fs.readFileSync(path.join(__dirname, '../netlify.toml'), 'utf8')), extra = path.join(root, '_headers')
  if (fs.existsSync(extra)) { let h; for (const l of fs.readFileSync(extra, 'utf8').split('\n')) if (/^\//.test(l)) headers.push(h = { for: l.trim(), values: {} }); else if (h && l.includes(':')) h.values[l.slice(0, l.indexOf(':')).trim()] = l.slice(l.indexOf(':') + 1).trim() }
  const file = p => { const f = path.join(root, p); return !f.startsWith(root) || /\/_(headers|redirects)$/.test(f) ? null : [f, path.join(f, 'index.html'), f + '.html'].find(x => fs.existsSync(x) && fs.statSync(x).isFile()) }
  const s = http.createServer(async (q, r) => {
    if (gate) { const x = await gate(new Request('http://x' + q.url, { headers: q.headers })); if (x) { r.writeHead(x.status, Object.fromEntries(x.headers)); return r.end(await x.text()) } }
    let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname) } catch { r.writeHead(400); return r.end() } let status = 200, f = file(p)
    if (!f) { const m = redirects.find(x => match(x.from, p)); if (m) { status = m.status; f = file(m.to) } else { status = 404; f = file('/404.html') ?? file('/index.html') } }
    const h = { 'Content-Type': T[f.split('.').pop()] ?? 'application/octet-stream' }; for (const x of headers) if (match(x.for, p)) Object.assign(h, x.values); delete h['Strict-Transport-Security'] // acá no hay https
    if (map) map(h, p); const gz = /\.(js|css|html|svg)$/.test(f) && /gzip/.test(q.headers['accept-encoding'] ?? ''); if (gz) h['Content-Encoding'] = 'gzip'
    r.writeHead(status, h); if (q.method === 'HEAD') return r.end(); const st = fs.createReadStream(f); gz ? st.pipe(zlib.createGzip()).pipe(r) : st.pipe(r)
  })
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok(s)))
}
module.exports = { serve, rules }
if (require.main === module) serve(process.argv[2] ?? 'dist', Number(process.argv[3] ?? 4173)).then(s => console.log('http://localhost:' + s.address().port))
