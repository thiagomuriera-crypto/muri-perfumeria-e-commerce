import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { IS_DEMO, IS_PREVIEW, api, errorText } from '../lib/api.ts'
import { nextStep, tierName, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import type { OrderResult } from '../lib/types.ts'
import { asset, finder, money, orderMessage, plural, safeUrl, title, waLink } from '../lib/util.ts'
import { Icon, Logo, Money, Qty, Star, TierArc, WaButton, WaIcon, photo, useDialog, useWa } from './ui.tsx'

const NAV = [['/catalogo', 'Catálogo'], ['/catalogo?cat=arabes', 'Perfumes árabes'], ['/catalogo?cat=disenador', 'Perfumes de diseñador'], ['/catalogo?ver=vendidos', 'Más vendidos'], ['/catalogo?ver=ofertas', 'Ofertas']] as const

export function Search({ onDone, autoFocus, id }: { onDone?: () => void; autoFocus?: boolean; id: string }) {
  const { products } = useStore(), nav = useNavigate(), [q, setQ] = useState(''), [open, setOpen] = useState(false), [i, setI] = useState(-1), box = useRef<HTMLFormElement>(null)
  const hits = useMemo(() => q.trim() ? products.filter(finder(q)) : [], [q, products])
  const top = hits.slice(0, 6), go = (to: string) => { nav(to); setOpen(false); setQ(''); setI(-1); (document.activeElement as HTMLElement)?.blur(); onDone?.() }
  const show = open && q.trim() !== ''
  return <form ref={box} className="search" role="search" onSubmit={e => { e.preventDefault(); if (top[i]) go(`/producto/${top[i].slug}`); else if (q.trim()) go(`/catalogo?q=${encodeURIComponent(q.trim())}`) }} onBlur={e => { if (!box.current?.contains(e.relatedTarget)) setOpen(false) }}>
    <Icon n="search" /><input id={id} type="search" autoComplete="off" autoFocus={autoFocus} placeholder="Buscá tu perfume" aria-label="Buscar perfumes" role="combobox" aria-expanded={show} aria-controls={id + '-list'} aria-activedescendant={i >= 0 ? `${id}-${i}` : undefined} value={q}
      onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true); setI(-1) }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(x + 1, top.length - 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(x - 1, -1)) } if (e.key === 'Escape') setOpen(false) }} />
    {show && <div className="results" id={id + '-list'} role="listbox">
      {top.map((p, n) => <button type="button" role="option" id={`${id}-${n}`} aria-selected={n === i} key={p.slug} onClick={() => go(`/producto/${p.slug}`)}><img src={asset(photo(p))} alt="" width={44} height={52} /><span><b>{p.name}</b>{p.brand}</span><em>{p.price_retail == null ? 'Consultar' : p.stock === 0 ? 'Sin stock' : money(unitPrice(p, 1)!)}</em></button>)}
      {hits.length > 6 && <button type="submit" className="more">Ver los {hits.length} resultados</button>}
      {!hits.length && <p>No encontramos “{q}”. Probá con otra marca o nota.</p>}</div>}
  </form>
}

const HELLO = 'Hola, MURI. Quiero hacer una consulta.'
function Header() {
  const wa = useWa(), { sum, setCartOpen, content, products } = useStore(), [menu, setMenu] = useState(false), [find, setFind] = useState(false), loc = useLocation(), d = useDialog(menu, () => setMenu(false))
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
      <nav aria-label="Principal">{NAV.map(([to, t]) => <NavLink key={to} to={to} className={() => here === to ? 'on' : ''} aria-current={here === to ? 'page' : undefined}>{t.startsWith('Perfumes ') ? <><i>Perfumes </i>{t.slice(9)}</> : t}</NavLink>)}<Link className="nav-may" to="/#mayorista"><Star />Precios mayoristas</Link></nav>
      <div className="only-d"><Search id="buscar" /></div>
      <button className="ico only-m" onClick={() => setFind(v => !v)} aria-label="Buscar" aria-expanded={find}><Icon n={find ? 'close' : 'search'} /></button>
      {wa.on && <a className="ico wa-head" {...wa.to(HELLO)} aria-label="Escribinos por WhatsApp"><WaIcon /></a>}
      <button className="ico cart-btn" data-cart onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${plural(sum.units)}`}><Icon n="bag" />{sum.units > 0 && <b key={sum.units}>{sum.units}</b>}</button>
    </div>{find && <div className="wrap find"><Search id="buscar-m" autoFocus onDone={() => setFind(false)} /></div>}</header>
    <dialog className="drawer left" {...d} aria-label="Menú"><div className="drawer-in menu"><div className="drawer-head"><Logo /><button className="ico" onClick={() => setMenu(false)} aria-label="Cerrar menú"><Icon n="close" /></button></div>
      {NAV.map(([to, t], k) => <Link key={to} to={to} onClick={() => setMenu(false)}>{k ? t : 'Ver todos los perfumes'}</Link>)}<Link className="nav-may" to="/#mayorista" onClick={() => setMenu(false)}><Star />Precios mayoristas</Link>
      <p>Marcas</p><div className="chips">{brands.map(b => <Link key={b} className="chip" to={`/catalogo?marca=${encodeURIComponent(b)}`}>{b}</Link>)}</div></div></dialog></>
}

function Cart() {
  const wa = useWa(), { cartOpen, setCartOpen, lines, sum, setQty, clear, content, reload, toast } = useStore(), close = () => setCartOpen(false), d = useDialog(cartOpen, close)
  const [name, setName] = useState(''), [delivery, setDelivery] = useState('coordinar'), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState<{ o: OrderResult; msg: string } | null>(null), key = useRef('')
  const sig = lines.map(l => l.product.slug + l.qty).join()
  useEffect(() => { key.current = crypto.randomUUID(); setError('') }, [sig])
  useEffect(() => { if (sig) setDone(null) }, [sig])
  async function send() {
    if (!wa.on) return
    setBusy(true); setError('')
    const tab = IS_PREVIEW ? null : window.open('', '_blank')
    try {
      const o = await (await api()).createOrder(lines.map(l => ({ slug: l.product.slug, qty: l.qty })), key.current, sum.total, name.trim(), delivery), msg = orderMessage(o, name.trim(), delivery)
      if (tab) { tab.opener = null; tab.location.href = waLink(content.settings.whatsapp, msg) }
      clear(); setDone({ o, msg })
    } catch (e) { tab?.close(); const t = errorText(e); await reload().catch(() => { }); setError(t) } finally { setBusy(false) }
  }
  return <dialog className="drawer right" {...d} aria-label="Carrito"><div className="drawer-in cart">
    <div className="drawer-head"><h2>Tu pedido{sum.units > 0 && <small>{plural(sum.units)}</small>}</h2><button className="ico" onClick={close} aria-label="Cerrar carrito"><Icon n="close" /></button></div>
    {done ? <div className="done"><Star /><h3>Pedido N.º {done.o.number} listo para enviar</h3><p>Mandanos este mensaje para que verifiquemos la disponibilidad. La venta se confirma cuando coordinamos el pago y la entrega.</p>
      <pre>{done.msg}</pre><a className="btn wide" {...wa.to(done.msg)}><WaIcon />Abrir WhatsApp</a>
      <button className="btn ghost wide" onClick={() => navigator.clipboard.writeText(done.msg).then(() => toast('Mensaje copiado.'), () => toast('No se pudo copiar. Seleccioná el texto a mano.'))}>Copiar mensaje</button>
      {!wa.ok && <p className="hint">Demostración: falta cargar el número de WhatsApp, así que se abre sin destinatario.</p>}</div>
    : !lines.length ? <div className="empty"><TierArc units={0} /><p>Tu carrito está vacío.</p><Link className="btn" to="/catalogo" onClick={close}>Explorar catálogo</Link></div>
    : <><div className="cart-scroll"><TierArc units={sum.units} />
      <ul className="lines">{lines.map(({ product: p, qty }) => { const u = unitPrice(p, sum.tier)!, r = p.price_retail!; return <li key={p.slug}><Link to={`/producto/${p.slug}`} onClick={close}><img src={asset(photo(p))} alt="" width={72} height={86} /></Link><div><p className="brand">{p.brand}</p><Link to={`/producto/${p.slug}`} onClick={close}><b>{p.name}</b></Link><p className="unit"><Money v={u} /> c/u{u < r && <s>{money(r)}</s>}</p><div className="line-foot"><Qty value={qty} onChange={n => setQty(p.slug, n)} max={p.stock} label={title(p)} /><button className="ico" aria-label={`Eliminar ${title(p)}`} onClick={() => setQty(p.slug, 0)}><Icon n="trash" /></button></div></div>
        <div className="sub"><Money v={u * qty} />{u < r && <small>Ahorrás {money((r - u) * qty)}</small>}</div></li> })}</ul>
      <div className="order-form"><label htmlFor="c-name">Tu nombre <small>(opcional)</small></label><input id="c-name" maxLength={80} autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} />
        <fieldset><legend>¿Cómo lo querés recibir?</legend>{[['envio', 'Envío'], ['retiro', 'Retiro'], ['coordinar', 'Lo vemos']].map(([v, t]) => <label key={v}><input type="radio" name="delivery" checked={delivery === v} onChange={() => setDelivery(v)} />{t}</label>)}</fieldset></div></div>
      <div className="cart-foot"><dl>{sum.savings > 0 && <><div><dt>A precio minorista</dt><dd><s>{money(sum.retail)}</s></dd></div><div className="save"><dt>Estás ahorrando</dt><dd><Money v={sum.savings} /></dd></div></>}<div className="total"><dt>Total <small>{tierName(sum.tier)}</small></dt><dd><Money v={sum.total} /></dd></div></dl>
        {error && <p className="error" role="alert">{error}</p>}<button className="btn wide" onClick={send} disabled={busy || !wa.on}><WaIcon />{!wa.on ? 'WhatsApp no disponible por ahora' : busy ? 'Verificando…' : 'Finalizar pedido por WhatsApp'}</button><p className="hint">No se cobra nada acá. El pago y la entrega se coordinan por WhatsApp.</p></div></>}
  </div></dialog>
}

function Footer() {
  const { content: { settings: s }, categories, products } = useStore(), ig = safeUrl(s.instagram_url), ml = safeUrl(s.mercadolibre_url)
  return <footer className="footer"><div className="wrap foot-grid"><div className="foot-brand"><Logo full /><p>Perfumes originales, por unidad o por mayor.</p></div>
    <nav aria-label="Catálogo"><h2>Catálogo</h2>{categories.map(c => <Link key={c.slug} to={`/catalogo?cat=${c.slug}`}>{c.name}</Link>)}{products.some(p => p.is_new) && <Link to="/catalogo?ver=nuevos">Novedades</Link>}{products.some(p => p.offer_price != null) && <Link to="/catalogo?ver=ofertas">Ofertas</Link>}</nav>
    <nav aria-label="Ayuda"><h2>Comprar</h2><Link to="/#mayorista">Precios mayoristas</Link><Link to="/#como-comprar">Cómo comprar</Link><Link to="/#envios">Envíos y retiro</Link><Link to="/#preguntas">Preguntas frecuentes</Link></nav>
    <div><h2>MURI</h2><Link to="/#nosotros">Quiénes somos</Link><WaButton className="" text={HELLO}>WhatsApp</WaButton>{ig && <a href={ig} target="_blank" rel="noopener noreferrer">Instagram</a>}{ml && <a href={ml} target="_blank" rel="noopener noreferrer">Mercado Libre</a>}<span>Remedios de Escalada, Zona Sur. Retiro con coordinación previa.</span></div></div>
    <p className="wrap legal">MURI Perfumería. Las marcas mencionadas pertenecen a sus titulares.{IS_DEMO && <> <Link to="/admin">Panel administrativo</Link></>}</p></footer>
}

/** Altura de cada pantalla visitada, para volver al mismo lugar del catálogo. */
const seen = new Map<string, number>()
export function Layout() {
  const how = useNavigationType()
  const wa = useWa(), { sum, toasts: all, cartOpen, setCartOpen } = useStore(), loc = useLocation(), toasts = cartOpen ? all.filter(t => !t.big) : all // en el carrito, el logro se muestra en el arco
  // Como popover, el aviso queda por encima del carrito abierto.
  const pop = useRef<HTMLDivElement>(null)
  useEffect(() => { const e = pop.current; if (!e?.showPopover) return; if (e.matches(':popover-open')) e.hidePopover(); if (toasts.length) e.showPopover() }, [all, cartOpen])
  useEffect(() => { const id = loc.hash.slice(1); if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60); else if (how === 'POP') { const y = seen.get(loc.key) ?? 0; requestAnimationFrame(() => scrollTo(0, y)) } else if (how === 'PUSH') scrollTo(0, 0) }, [loc.pathname, loc.hash, loc.key]) // filtrar reemplaza la dirección y no mueve la página
  useEffect(() => { const f = () => { seen.set(loc.key, scrollY) }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f) }, [loc.key])
  return <><a className="skip" href="#contenido">Ir al contenido</a>
    {IS_DEMO && <details className="demo"><summary><b>Versión de prueba</b> con datos provisorios <u>Ver cuáles</u></summary><p>El catálogo y los precios salen de tu Excel. Todavía son provisorios: las fotos, el stock, el precio desde 6 unidades y qué perfumes figuran como nuevos o más vendidos.</p></details>}
    <Header /><main id="contenido"><Outlet /></main><Footer /><Cart />
    <div className="toasts" role="status" popover="manual" ref={pop}>{toasts.map(t => <div key={t.id} className={t.big ? 'toast big' : 'toast'}>{t.big && <Star />}{t.text}</div>)}</div>
    {sum.units > 0 && !cartOpen && <button className="pill" onClick={() => setCartOpen(true)}><span className="pips" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < sum.units ? 'on' : ''} />)}</span><span>{sum.savings > 0 ? <>Estás ahorrando <Money v={sum.savings} /></> : nextStep(sum.units)}</span></button>}
    {wa.on && <a className="wa-float" {...wa.to(HELLO)} aria-label="Escribinos por WhatsApp"><WaIcon /></a>}</>
}
