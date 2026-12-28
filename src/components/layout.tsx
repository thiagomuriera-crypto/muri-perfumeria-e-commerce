import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { IS_DEMO, IS_STAGING, IS_TEST } from '../lib/api.ts'
import { unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import { finder, money, plural, safeUrl } from '../lib/util.ts'
import { Cart } from './cart.tsx'
import { Dest, Icon, Logo, Money, Star, Thumb, WaButton, WaIcon, useDialog, useWa } from './ui.tsx'

const NAV = [['/catalogo', 'Catálogo'], ['/catalogo?cat=arabes', 'Perfumes árabes'], ['/catalogo?cat=disenador', 'Perfumes de diseñador'], ['/catalogo?ver=vendidos', 'Más vendidos'], ['/catalogo?ver=ofertas', 'Ofertas']] as const
/** Más vendidos y Ofertas aparecen solo cuando hay alguno: el menú no lleva a pantallas vacías. */
const useNav = () => { const { products } = useStore(); return NAV.filter(([to]) => to.endsWith('vendidos') ? products.some(p => p.bestseller) : to.endsWith('ofertas') ? products.some(p => p.offer_price != null) : true) }

export function Search({ onDone, autoFocus, id }: { onDone?: () => void; autoFocus?: boolean; id: string }) {
  const { products } = useStore(), nav = useNavigate(), [q, setQ] = useState(''), [open, setOpen] = useState(false), [i, setI] = useState(-1), box = useRef<HTMLFormElement>(null)
  const hits = useMemo(() => q.trim() ? products.filter(finder(q)) : [], [q, products])
  const top = hits.slice(0, 6), go = (to: string) => { nav(to); setOpen(false); setQ(''); setI(-1); (document.activeElement as HTMLElement)?.blur(); onDone?.() }
  const show = open && q.trim() !== ''
  return <form ref={box} className="search" role="search" onSubmit={e => { e.preventDefault(); if (top[i]) go(`/producto/${top[i].slug}`); else if (q.trim()) go(`/catalogo?q=${encodeURIComponent(q.trim())}`) }} onBlur={e => { if (!box.current?.contains(e.relatedTarget)) setOpen(false) }}>
    <Icon n="search" /><input id={id} type="search" autoComplete="off" autoFocus={autoFocus} placeholder="Buscá tu perfume" aria-label="Buscar perfumes" role="combobox" aria-expanded={show} aria-controls={id + '-list'} aria-activedescendant={i >= 0 ? `${id}-${i}` : undefined} value={q}
      onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true); setI(-1) }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(x + 1, top.length - 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(x - 1, -1)) } if (e.key === 'Escape') setOpen(false) }} />
    {show && <div className="results" id={id + '-list'} role="listbox">
      {top.map((p, n) => <button type="button" role="option" id={`${id}-${n}`} aria-selected={n === i} key={p.slug} onClick={() => go(`/producto/${p.slug}`)}><Thumb p={p} /><span><b>{p.name}</b>{p.brand}</span><em>{p.price_retail == null ? 'Consultar' : p.stock === 0 ? 'Sin stock' : money(unitPrice(p, 1)!)}</em></button>)}
      {hits.length > 6 && <button type="submit" className="more">Ver los {hits.length} resultados</button>}
      {!hits.length && <p>No encontramos “{q}”. Probá con otra marca o nota.</p>}</div>}
  </form>
}

/** Estado del pedido. Vive en el encabezado, no flota: así nunca tapa precios ni botones. */
function OrderBar() {
  const { sum, setCartOpen, adv } = useStore(), left = sum.tier === 1 ? 3 - sum.units : adv ? 6 - sum.units : 0, goal = sum.tier === 1 ? 'el precio mayorista' : 'el mejor precio'
  return <button className="order-bar" onClick={() => setCartOpen(true)}><span className="pips" aria-hidden="true">{Array.from({ length: adv ? 6 : 3 }, (_, i) => <i key={i} className={i < sum.units ? 'on' : ''} />)}</span>
    {sum.savings > 0 && <span>Tu pedido ahorra <Money v={sum.savings} /></span>}{left > 0 && <span className={sum.savings > 0 ? 'extra' : ''}>{left === 1 ? 'Falta' : 'Faltan'} {plural(left)} para {goal}</span>}{left <= 0 && sum.savings <= 0 && <span>Ver tu pedido</span>}</button>
}
const HELLO = 'Hola, MURI. Quiero hacer una consulta.'
function Header() {
  const nav = useNav(), wa = useWa(), { sum, setCartOpen, content, products } = useStore(), [menu, setMenu] = useState(false), [find, setFind] = useState(false), loc = useLocation(), d = useDialog(menu, () => setMenu(false))
  useEffect(() => { setMenu(false); setFind(false) }, [loc])
  const here = loc.pathname + loc.search, bar = content.settings.bar.filter(Boolean), brands = [...new Set(products.map(p => p.brand))].sort()
  const [slim, setSlim] = useState(false), [msg, setMsg] = useState(0)
  // Dos umbrales distintos para que no titile cerca del límite.
  useEffect(() => { const f = () => setSlim(v => scrollY > (v ? 40 : 120)); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [])
  useEffect(() => { if (bar.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => { if (!document.hidden) setMsg(m => m + 1) }, 4500); return () => clearInterval(t) }, [bar.length])
  return <><div className="topbar"><ul>{bar.map((b, k) => <li key={b} className={k === msg % bar.length ? 'on' : ''}>{b}</li>)}</ul></div>
    <header className={slim ? 'header slim' : 'header'}><div className="wrap header-row">
      <button className="ico only-m" onClick={() => setMenu(true)} aria-label="Abrir menú"><Icon n="menu" /></button>
      <Link to="/" className="brandmark" aria-label="MURI, ir al inicio"><Logo /></Link>
      <nav aria-label="Principal">{nav.map(([to, t]) => <NavLink key={to} to={to} className={() => here === to ? 'on' : ''} aria-current={here === to ? 'page' : undefined}>{t.startsWith('Perfumes ') ? <><i>Perfumes </i>{t.slice(9)}</> : t}</NavLink>)}<Link className="nav-may" to="/#mayorista"><Star />Precios mayoristas</Link></nav>
      <div className="only-d"><Search id="buscar" /></div>
      <button className="ico only-m" onClick={() => setFind(v => !v)} aria-label="Buscar" aria-expanded={find}><Icon n={find ? 'close' : 'search'} /></button>
      {wa.on && <a className="ico wa-head" {...wa.to(HELLO)} aria-label="Escribinos por WhatsApp"><WaIcon /></a>}
      <button className="ico cart-btn" data-cart onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${plural(sum.units)}`}><Icon n="bag" />{sum.units > 0 && <b key={sum.units}>{sum.units}</b>}</button>
    </div>{find && <div className="wrap find"><Search id="buscar-m" autoFocus onDone={() => setFind(false)} /></div>}{sum.units > 0 && <OrderBar />}</header>
    <dialog className="drawer left" {...d} aria-label="Menú"><div className="drawer-in menu"><div className="drawer-head"><Logo /><button className="ico" onClick={() => setMenu(false)} aria-label="Cerrar menú"><Icon n="close" /></button></div>
      {nav.map(([to, t], k) => <Link key={to} to={to} onClick={() => setMenu(false)}>{k ? t : 'Ver todos los perfumes'}</Link>)}<Link className="nav-may" to="/#mayorista" onClick={() => setMenu(false)}><Star />Precios mayoristas</Link>
      <p>Marcas</p><div className="chips">{brands.map(b => <Link key={b} className="chip" to={`/catalogo?marca=${encodeURIComponent(b)}`}>{b}</Link>)}</div></div></dialog></>
}

function Footer() {
  const { content: { settings: s }, categories, products } = useStore(), ig = safeUrl(s.instagram_url), ml = safeUrl(s.mercadolibre_url)
  return <footer className="footer"><div className="wrap foot-grid"><div className="foot-brand"><Logo full /><p>Perfumes originales, por unidad o por mayor.</p></div>
    <nav aria-label="Catálogo"><h2>Catálogo</h2>{categories.map(c => <Link key={c.slug} to={`/catalogo?cat=${c.slug}`}>{c.name}</Link>)}{products.some(p => p.is_new) && <Link to="/catalogo?ver=nuevos">Novedades</Link>}{products.some(p => p.offer_price != null) && <Link to="/catalogo?ver=ofertas">Ofertas</Link>}</nav>
    <nav aria-label="Ayuda"><h2>Comprar</h2><Link to="/#mayorista">Precios mayoristas</Link><Link to="/#como-comprar">Cómo comprar</Link><Link to="/#envios">Envíos y retiro</Link><Link to="/#preguntas">Preguntas frecuentes</Link></nav>
    <div><h2>MURI</h2><Link to="/#nosotros">Quiénes somos</Link><WaButton className="" text={HELLO}>WhatsApp</WaButton>{ig && <a href={ig} target="_blank" rel="noopener noreferrer">Instagram</a>}{ml && <a href={ml} target="_blank" rel="noopener noreferrer">Mercado Libre</a>}<span>Remedios de Escalada, Zona Sur. Retiro con coordinación previa.</span></div></div>
    <p className="wrap legal">MURI Perfumería. Las marcas mencionadas pertenecen a sus titulares.{IS_DEMO && <> <Link to="/admin">Panel administrativo</Link></>}</p></footer>
}

/** En la demostración y en el sitio de prueba: adónde iría el mensaje y qué diría, sin abrir WhatsApp. */
function WaDraft() {
  const { draft, setDraft } = useStore(), close = () => setDraft(null), d = useDialog(draft !== null, close)
  return <dialog className="confirm wa-draft" {...d} aria-labelledby="wa-title"><h2 id="wa-title">Así se abriría WhatsApp</h2><p>Es una prueba: no se abre ni se envía nada.</p><Dest key={draft} text={draft ?? ''} /><pre tabIndex={0} aria-label="Mensaje">{draft}</pre><button className="btn wide" onClick={close}>Entendido</button></dialog>
}

/** Altura de cada pantalla visitada, para volver al mismo lugar del catálogo. */
const seen = new Map<string, number>()
export function Layout() {
  const how = useNavigationType()
  const wa = useWa(), { sum, toasts: all, cartOpen } = useStore(), loc = useLocation(), toasts = cartOpen ? all.filter(t => !t.big) : all // en el carrito, el logro se muestra en el arco
  // La franja del pedido agranda el encabezado: se compensa para que nada se mueva bajo el dedo.
  const bar = sum.units > 0, had = useRef(bar)
  useLayoutEffect(() => { if (had.current === bar) return; had.current = bar; const h = document.querySelector<HTMLElement>('.order-bar')?.offsetHeight ?? 36; if (scrollY > 0) scrollBy({ top: bar ? h : -h, behavior: 'instant' }) }, [bar])
  // Como popover, el aviso queda por encima del carrito abierto.
  const pop = useRef<HTMLDivElement>(null)
  useEffect(() => { const e = pop.current; if (!e?.showPopover) return; if (e.matches(':popover-open')) e.hidePopover(); if (toasts.length) e.showPopover() }, [all, cartOpen])
  useEffect(() => { const id = loc.hash.slice(1); if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60); else if (how === 'POP') { const y = seen.get(loc.key) ?? 0; requestAnimationFrame(() => scrollTo(0, y)) } else if (how === 'PUSH') scrollTo(0, 0) }, [loc.pathname, loc.hash, loc.key]) // filtrar reemplaza la dirección y no mueve la página
  useEffect(() => { const f = () => { seen.set(loc.key, scrollY) }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [loc.key])
  return <><a className="skip" href="#contenido">Ir al contenido</a>
    {IS_DEMO && <details className="demo"><summary><b>Versión de prueba</b>, no vende <u>Qué falta</u></summary><p>El catálogo y los precios salen de tu Excel. Todavía falta confirmar la disponibilidad y sumar las fotos reales de cada perfume. WhatsApp no se abre: te mostramos el destino y el mensaje.</p></details>}
    {IS_STAGING && <details className="demo"><summary><b>Sitio de prueba</b>, no vende <u>Qué significa</u></summary><p>Los pedidos quedan solo en la base de prueba y WhatsApp no se abre. Usá datos inventados, no los de una persona real.</p></details>}
    <Header /><main id="contenido"><Outlet /></main><Footer /><Cart />{IS_TEST && <WaDraft />}
    <div className="toasts" role="status" popover="manual" ref={pop}>{toasts.map(t => <div key={t.id} className={t.big ? 'toast big' : 'toast'}>{t.big && <Star />}{t.text}</div>)}</div>
    {wa.on && <a className="wa-float" {...wa.to(HELLO)} aria-label="Escribinos por WhatsApp"><WaIcon /></a>}</>
}
