import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Avail, Icon, Money, Price, Qty, useDialog } from '../components/ui.tsx'
import { CLIMAS, ESCENAS, NOTAS, type Escena } from '../data/escenas.ts'
import { FRASCOS } from '../data/frascos.ts'
import { unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import type { Product } from '../lib/types.ts'
import { asset, buyable, title } from '../lib/util.ts'
import '../cine.css'

type Scene = { e: Escena; p: Product; bottle: string }
/** Solo entran perfumes que se pueden comprar y tienen su frasco: si uno se queda sin stock o sin precio, su escena desaparece sola. */
export const scenes = (products: Product[]): Scene[] => ESCENAS.flatMap(e => { const p = products.find(x => x.slug === e.slug), bottle = FRASCOS[e.slug]; return p && bottle && buyable(p) ? [{ e, p, bottle }] : [] })
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, EVERY = 7000
const bg = (c: string, m = '') => asset(`img/ambientes/${c}${m}.webp`)

/** Lugares de los ingredientes alrededor del frasco, en % del escenario: x, y, tamaño, plano (0 detrás · 1 a la par · 2 delante, fuera de foco) y giro. */
const PLACES = [[17, 70, 27, 1, -14], [79, 19, 20, 1, 12], [84, 64, 25, 1, 8], [22, 24, 21, 1, -8], [6, 47, 13, 0, 24], [63, 6, 11, 0, -30], [101, 92, 34, 2, 30]]

function Stage({ s, first }: { s: Scene; first: boolean }) {
  const { e, bottle } = s, url = asset(bottle), named = new Set<string>()
  return <div className="c-stage" aria-hidden="true">
    <i className="c-halo" />
    {e.notas.slice(0, PLACES.length).map((n, k) => { const [x, y, w, z, r] = PLACES[k], label = z === 1 && !named.has(NOTAS[n]) && NOTAS[n]; if (label) named.add(label)
      return <div key={k} className={`c-nota z${z}`} style={{ left: x + '%', top: y + '%', width: w + '%', '--k': k, '--r': r + 'deg', '--dx': (50 - x) * 100 / w + '%', '--dy': (52 - y) * 100 / w + '%', '--p': [.5, 1, 2.1][z] } as CSSProperties}><div className="c-par"><div className="c-ent"><div className="c-flo"><img src={asset(`img/notas/${n}.webp`)} alt="" width={440} height={440} decoding="async" fetchPriority="low" />{label && <span>{label}</span>}</div></div></div></div> })}
    <div className="c-frasco" style={{ '--alto': e.alto, '--p': -.45 } as CSSProperties}><div className="c-par"><div className="c-ent"><div className="c-flo"><img src={url} alt="" decoding="async" fetchPriority={first ? 'high' : 'auto'} /><i style={{ maskImage: `url("${url}")`, WebkitMaskImage: `url("${url}")` }} /></div><img className="c-refl" src={url} alt="" decoding="async" /></div></div></div>
  </div>
}
function Info({ s, h1 }: { s: Scene; h1: ReactNode }) {
  const { add, qtyOf, setQty, sum } = useStore(), { p, e } = s, q = qtyOf(p.slug), now = unitPrice(p, sum.tier)!, w = unitPrice(p, 2), meta = [p.concentration, p.ml && `${p.ml} ml`].filter(Boolean).join(' · ')
  const names = [...new Set(e.notas.map(n => NOTAS[n]))]
  return <div className="c-info">{h1}<p className="brand">{p.brand}{meta && <span> · {meta}</span>}</p><h2><Link to={`/producto/${p.slug}`}>{p.name}</Link></h2><p className="c-frase">{e.frase}</p>
    <p className="c-notas"><span className="sr">Algunas de sus notas: </span>{names.slice(0, 5).join(' · ')}</p>
    <div className="c-compra"><div><p className="price"><Money v={now} />{now < p.price_retail! && <s><Price v={p.price_retail!} /></s>}</p>{sum.tier === 1 && w != null && w < now && <p className="c-may">Desde 3 perfumes, <b><Price v={w} /></b> c/u</p>}<Avail p={p} /></div>
      <div className="row">{q ? <Qty value={q} onChange={n => setQty(p.slug, n)} max={p.stock} label={title(p)} /> : <button className="btn" onClick={ev => add(p, 1, ev.currentTarget)}><Icon n="bag" />Agregar al carrito</button>}<Link className="btn line" to={`/producto/${p.slug}`} aria-label={`Ver ficha de ${title(p)}`}>Ver ficha</Link></div></div></div>
}
/** Polvo de luz. Un solo lienzo para todas las escenas; se detiene fuera de pantalla y no existe con movimiento reducido. */
function Dust({ color, falls, run }: { color: string; falls?: boolean; run: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), look = useRef({ color, falls }); look.current = { color, falls }
  useEffect(() => {
    const c = ref.current!, x = c.getContext('2d'); if (!run || !x || calm()) return
    const small = innerWidth < 760, dots = Array.from({ length: small ? 16 : 38 }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() ** 3 * (small ? 3 : 5), v: .2 + Math.random() * .8, f: Math.random() * 6.28 })); let id = 0, last = 0
    const fit = () => { const k = Math.min(devicePixelRatio, 1.5); c.width = c.clientWidth * k; c.height = c.clientHeight * k }; fit(); const o = new ResizeObserver(fit); o.observe(c)
    const draw = (t: number) => { id = requestAnimationFrame(draw); if (t - last < 30) return; const d = Math.min(60, t - last) / 1000; last = t; x.clearRect(0, 0, c.width, c.height); x.fillStyle = look.current.color
      for (const p of dots) { p.y += (look.current.falls ? .045 : -.04) * p.v * d; p.x += Math.sin(t / 2600 + p.f) * .00035; if (p.y < -.05) p.y = 1.05; if (p.y > 1.05) p.y = -.05; x.globalAlpha = (.25 + .4 * Math.abs(Math.sin(t / 1900 + p.f))) / Math.max(1, p.r * .55); x.beginPath(); x.arc(p.x * c.width, p.y * c.height, p.r * c.width / (small ? 500 : 1100), 0, 6.3); x.fill() } }
    id = requestAnimationFrame(draw); return () => { cancelAnimationFrame(id); o.disconnect() }
  }, [run])
  return <canvas ref={ref} className="c-polvo" aria-hidden="true" />
}
function Credits() {
  const [open, setOpen] = useState(false), [list, setList] = useState<string[][]>([]), d = useDialog(open, () => setOpen(false))
  const show = async () => { setOpen(true); setList((await import('../data/creditos.json')).default) }
  return <><button className="c-cred" onClick={show} aria-label="Créditos de las fotos">Créditos<i> de las fotos</i></button><dialog className="c-dial" {...d} aria-labelledby="t-cred"><div><button className="ico" onClick={() => setOpen(false)} aria-label="Cerrar"><Icon n="close" /></button><h2 id="t-cred">Fotos de los ingredientes</h2><p>Publicadas en Flickr con licencia <a href="https://creativecommons.org/licenses/by/2.0/deed.es" target="_blank" rel="noopener noreferrer">CC BY 2.0</a>. Las recortamos del fondo.</p><ul>{list.filter((x, i) => list.findIndex(y => y[3] === x[3]) === i).map(([n, t, by, url]) => <li key={n}><b>{NOTAS[n]}</b><a href={url} target="_blank" rel="noopener noreferrer">{t}</a>, de {by}</li>)}</ul></div></dialog></>
}

export function Cine({ list }: { list: Scene[] }) {
  const { content: { banners } } = useStore(), box = useRef<HTMLElement>(null), n = list.length
  const [{ i, prev, dir }, set] = useState({ i: 0, prev: -1, dir: 1 }), [play, setPlay] = useState(() => !calm()), [hold, setHold] = useState(false), [seen, setSeen] = useState(true), [ready, setReady] = useState(false), cur = Math.min(i, n - 1)
  const go = (k: number, d = 1) => set(v => { const t = (k + n) % n; return t === v.i ? v : { i: t, prev: v.i, dir: d } }), run = play && !hold && seen && n > 1, c = CLIMAS[list[cur].e.clima]
  useEffect(() => { if (!run) return; const t = setTimeout(() => go(cur + 1), EVERY); return () => clearTimeout(t) }, [run, cur])
  useEffect(() => { if (prev < 0) return; const t = setTimeout(() => set(v => v.prev === prev ? { ...v, prev: -1 } : v), 1500); return () => clearTimeout(t) }, [prev, cur])
  // Las escenas vecinas se cargan cuando la primera ya se ve; el resto, recién al acercarse.
  useEffect(() => { const on = () => setTimeout(() => setReady(true), 600); if (document.readyState === 'complete') { const t = on(); return () => clearTimeout(t) } addEventListener('load', on, { once: true }); return () => removeEventListener('load', on) }, [])
  useEffect(() => { const e = box.current!, o = new IntersectionObserver(([x]) => setSeen(x.isIntersecting && !document.hidden), { threshold: .25 }), vis = () => { const r = e.getBoundingClientRect(); setSeen(!document.hidden && r.bottom > r.height * .25) }; o.observe(e); document.addEventListener('visibilitychange', vis); return () => { o.disconnect(); document.removeEventListener('visibilitychange', vis) } }, [])
  // Profundidad: cada plano acompaña al cursor con distinta intensidad.
  useEffect(() => {
    const e = box.current!; if (calm() || !matchMedia('(hover: hover)').matches) return; let x = 0, y = 0, a = 0, b = 0, id = 0
    const f = () => { a += (x - a) * .07; b += (y - b) * .07; e.style.setProperty('--mx', a.toFixed(3)); e.style.setProperty('--my', b.toFixed(3)); id = Math.abs(x - a) + Math.abs(y - b) > .004 ? requestAnimationFrame(f) : 0 }
    const on = (ev: PointerEvent) => { const r = e.getBoundingClientRect(); x = (ev.clientX - r.left) / r.width * 2 - 1; y = (ev.clientY - r.top) / r.height * 2 - 1; id ||= requestAnimationFrame(f) }
    e.addEventListener('pointermove', on); return () => { e.removeEventListener('pointermove', on); cancelAnimationFrame(id) }
  }, [])
  const at = useRef<{ x: number; y: number } | null>(null), near = (k: number) => k === cur || k === prev || ready && (k === (cur + 1) % n || k === (cur - 1 + n) % n)
  return <section ref={box} className={`cine ${c.claro ? 'claro' : 'dark'} ${seen ? '' : 'quieto'}`} style={{ '--dir': dir, '--velo': c.velo, '--luz': c.luz } as CSSProperties} aria-roledescription="carrusel" aria-label="Fragancias para descubrir"
    onPointerDown={e => { at.current = e.pointerType !== 'mouse' && !(e.target as Element).closest('.qty') ? { x: e.clientX, y: e.clientY } : null }} onPointerUp={e => { const s = at.current; at.current = null; if (!s) return; const dx = e.clientX - s.x; if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.3) go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1) }} onPointerCancel={() => { at.current = null }}
    onFocus={e => { if (e.target.matches(':focus-visible')) setHold(true) }} onBlur={() => setHold(false)}>
    {list.map((s, k) => near(k) && <div key={s.e.slug} className={`c-esc ${k === cur ? 'on' : k === prev ? 'out' : ''} ${prev < 0 && !ready ? 'ini' : ''}`} style={{ '--luz': CLIMAS[s.e.clima].luz, '--velo': CLIMAS[s.e.clima].velo } as CSSProperties} role="group" aria-roledescription="diapositiva" aria-label={`${k + 1} de ${n}: ${title(s.p)}`} inert={k !== cur}>
      <div className="c-fondo"><picture><source media="(max-width: 1000px)" srcSet={bg(s.e.clima, '-m')} /><img src={bg(s.e.clima)} alt="" width={1760} height={992} fetchPriority={k === 0 ? 'high' : 'low'} /></picture></div>
      <Stage s={s} first={k === 0} />
      <div className="wrap" onPointerOver={e => { if (e.pointerType === 'mouse') setHold(!!(e.target as Element).closest('.c-info')) }} onPointerLeave={() => setHold(false)} onClick={e => { if ((e.target as Element).closest('.c-compra')) setPlay(false) }}><Info s={s} h1={k === cur ? <h1>{banners[0]?.title || 'Perfumes árabes y de diseñador'}</h1> : <p className="c-h1" aria-hidden="true">{banners[0]?.title}</p>} /></div></div>)}
    <Dust color={c.luz} falls={c.cae} run={seen} />
    <div className="c-pie wrap">{n > 1 && <div className={`c-nav ${run ? 'run' : ''}`} onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(cur + d, d) } }}>
      <button className="c-fl" onClick={() => go(cur - 1, -1)} aria-label="Perfume anterior"><Icon n="left" /></button><button className="c-fl" onClick={() => go(cur + 1)} aria-label="Perfume siguiente"><Icon n="right" /></button>
      <div className="c-pips">{list.map((s, k) => <button key={k} className={k === cur ? 'pip on' : 'pip'} onClick={() => go(k, k < cur ? -1 : 1)} aria-label={`Ver ${title(s.p)}`} aria-current={k === cur} />)}</div>
      <button className="c-fl" onClick={() => setPlay(v => !v)} aria-label={play ? 'Pausar el cambio automático' : 'Reanudar el cambio automático'}><Icon n={play ? 'pause' : 'play'} /></button></div>}
      <p className="c-leg"><span>Imagen ilustrativa</span><Credits /></p></div>
  </section>
}
