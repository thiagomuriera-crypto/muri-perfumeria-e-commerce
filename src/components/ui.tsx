import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import logo from '../logo-paths.json'
import { IS_DEMO, IS_TEST } from '../lib/api.ts'
import { nextStep, tierFor, tiers, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import { realPhoto } from '../lib/products.ts'
import type { Product } from '../lib/types.ts'
import { waOk } from '../lib/content.ts'
import { asset, availability, buyable, linkMask, money, phoneMask, phoneText, title, waLink } from '../lib/util.ts'

export function Logo({ full }: { full?: boolean }) {
  return <svg className="logo" viewBox={full ? '200 220 860 835' : '205 225 845 505'} role="img" aria-label="MURI Perfumería"><path fill="currentColor" fillRule="evenodd" d={logo.top + logo.word + (full ? logo.line + logo.tag : '')} />{full && <path className="logo-gold" d={logo.gold} />}</svg>
}
export const Star = () => <svg className="star" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 2Q34 30 62 32Q34 34 32 62Q30 34 2 32Q30 30 32 2Z" /></svg>
const I: Record<string, string> = {
  search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14M16.2 16.2L21 21', bag: 'M5 8h14l1 13H4zM8.5 10V7a3.5 3.5 0 0 1 7 0v3', menu: 'M3 7h18M3 12h18M3 17h18', close: 'M5 5l14 14M19 5L5 19', left: 'M15 4l-8 8l8 8', right: 'M9 4l8 8l-8 8', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6',
  truck: 'M2 6h12v10H2zM14 10h4l4 3.5V16h-8M6.5 16a2 2 0 1 0 0 4a2 2 0 0 0 0-4M17.5 16a2 2 0 1 0 0 4a2 2 0 0 0 0-4', check: 'M4 12.5l5 5L20 6.5', years: 'M4 5.5h16V21H4zM4 10h16M8 3v4M16 3v4M12 12.2l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z', pause: 'M9 6v12M15 6v12', play: 'M8 5.5v13l10.5-6.5z', chat: 'M4 4h16v12H10l-5 4v-4H4z', seal: 'M12 3l2.4 2 3.1-.2.8 3 2.6 1.7-1.2 2.9 1.2 2.9-2.6 1.7-.8 3-3.1-.2L12 22l-2.4-2.2-3.1.2-.8-3-2.6-1.7 1.2-2.9-1.2-2.9 2.6-1.7.8-3 3.1.2zM8.7 12.4l2.3 2.3 4.4-4.6', layers: 'M7 9h10v12H7zM10 9V6h4v3M9.5 3h5v3h-5z', bolt: 'M13 2L5 13h6l-1 9 9-12h-6z', pin: 'M12 21s7-6.4 7-11.5A7 7 0 0 0 5 9.5C5 14.6 12 21 12 21M12 7a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5', filter: 'M3 6h18M6 12h12M10 18h4'
}
export const Icon = ({ n }: { n: string }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={I[n]} /></svg>
export const WaIcon = () => <svg className="icon wa" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2m0 1.8a8.2 8.2 0 1 1-4.3 15.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 0 1 12 3.8M8.6 7.4c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.3s1 2.7 1.1 2.8c.1.2 1.9 3 4.7 4.1 2.3.9 2.8.7 3.3.7s1.6-.7 1.9-1.3c.2-.6.2-1.2.1-1.3l-.5-.3-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-2.9c-.2-.3 0-.4.1-.5l.7-.9v-.5l-.8-1.9c-.2-.5-.4-.5-.6-.5z" /></svg>

/** Importe con los centavos más chicos, para que entre en lugares angostos sin esconderlos. */
export const Price = ({ v }: { v: number }) => { const [a, c] = money(v).split(','); return <>{a}{c && <span className="ct">,{c}</span>}</> }
/** Número que se anima al cambiar: en el camino va en pesos enteros y termina en el importe exacto. */
export function Money({ v }: { v: number }) {
  const [n, set] = useState(v), last = useRef(v)
  useEffect(() => {
    const a = last.current; last.current = v; if (a === v) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return set(v)
    let id = 0; const t0 = performance.now(), f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 420)); set(k < 1 ? Math.round(a + (v - a) * (1 - (1 - k) ** 3)) : v); if (k < 1) id = requestAnimationFrame(f) }
    id = requestAnimationFrame(f); return () => { cancelAnimationFrame(id); set(v) }
  }, [v])
  return <span className="num"><Price v={n} /></span>
}
export function WaButton({ text, children, className = 'btn' }: { text: string; children: ReactNode; className?: string }) {
  const wa = useWa()
  return wa.on ? <a className={className} {...wa.to(text)}><WaIcon />{children}</a> : null
}
/** Sin un número válido, la tienda real no ofrece WhatsApp. En la demostración y en el sitio de prueba nunca se abre: se muestran el destino y el mensaje. */
export function useWa() {
  const { content, setDraft } = useStore(), ok = waOk(content.settings.whatsapp)
  return { ok, on: ok || IS_DEMO, to: (text: string): React.AnchorHTMLAttributes<HTMLAnchorElement> => IS_TEST ? { href: '#whatsapp', role: 'button', onClick: e => { e.preventDefault(); setDraft(text) } } : { href: waLink(content.settings.whatsapp, text), target: '_blank', rel: 'noopener noreferrer' } }
}
/** Demostración: adónde iría el mensaje. El número va tapado hasta que se pide verlo, así una captura no lo publica. */
export function Dest({ text }: { text: string }) {
  const { content } = useStore(), [show, setShow] = useState(false), n = content.settings.whatsapp, url = waLink(n, text)
  if (!waOk(n)) return <p className="dest">Destino: <b>sin número cargado</b></p>
  return <dl className="dest"><div><dt>Destino</dt><dd>{show ? phoneText(n) : phoneMask(n)}<button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Mostrar número'}</button></dd></div><div><dt>Dirección final</dt><dd><code>{show ? url : linkMask(url)}</code></dd></div></dl>
}
/** Sin foto autorizada: el arco y la estrella del logo, nunca un envase que se pueda confundir con el real. */
const NoPhoto = ({ mini }: { mini?: boolean }) => <span className={mini ? 'ph tiny' : 'ph'} aria-hidden={mini}><svg viewBox="0 0 120 64" aria-hidden="true"><path d="M8 54C28 10 84 2 112 54" /><path className="s" d="M60 26Q61.6 43 78 44Q61.6 45 60 62Q58.4 45 42 44Q58.4 43 60 26Z" /></svg>{!mini && <small>Foto pendiente</small>}</span>
export const Photo = ({ p, n = 0, eager }: { p: Product; n?: number; eager?: boolean }) => realPhoto(p) ? <img className="real" src={asset(p.images[n])} alt={(p.photo_alt?.trim() || title(p)) + (n ? `, foto ${n + 1}` : '')} width={800} height={960} loading={eager ? 'eager' : 'lazy'} decoding="async" /> : <NoPhoto />
/** Miniatura junto al nombre: decorativa para lectores de pantalla. */
export const Thumb = ({ p }: { p: Product }) => realPhoto(p) ? <img className="real" src={asset(p.images[0])} alt="" width={88} height={104} loading="lazy" decoding="async" /> : <NoPhoto mini />

export function Qty({ value, onChange, max, label }: { value: number; onChange: (n: number) => void; max?: number | null; label: string }) {
  const [blank, setBlank] = useState(false) // vaciar el campo para escribir otro número no quita el perfume
  return <div className="qty" role="group" aria-label={`Cantidad de ${label}`}><button type="button" onClick={() => { setBlank(false); onChange(value - 1) }} aria-label="Quitar uno"><Icon n="minus" /></button><input inputMode="numeric" aria-label="Cantidad" value={blank ? '' : value} onBlur={() => setBlank(false)} onChange={e => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 3)); setBlank(!n); if (n) onChange(n) }} /><button type="button" onClick={() => { setBlank(false); onChange(value + 1) }} disabled={value >= Math.min(max ?? 999, 999)} aria-label="Agregar uno"><Icon n="plus" /></button></div>
}
export function Avail({ p }: { p: Product }) { const a = availability(p); return <span className={'avail ' + a.k}>{a.t}</span> }

/** Consultar por un perfume que no se puede agregar; sin WhatsApp, lleva a la ficha. */
export const Consult = ({ p }: { p: Product }) => useWa().on ? <WaButton className="btn ghost small" text={`Hola, MURI. Quiero consultar por ${title(p)}.`}>Consultar</WaButton> : <Link className="btn ghost small" to={`/producto/${p.slug}`}>Ver ficha</Link>

export function Card({ p }: { p: Product }) {
  const { add, qtyOf, setQty, sum, adv } = useStore(), q = qtyOf(p.slug), now = unitPrice(p, sum.tier), w = unitPrice(p, 2), a = !adv || p.price_advanced == null ? null : unitPrice(p, 3)
  const meta = [p.concentration, p.ml && `${p.ml} ml`].filter(Boolean).join(' · ')
  return <article className={p.stock === 0 ? 'card gone' : 'card'}>
    <Link to={`/producto/${p.slug}`} className="card-img" tabIndex={-1} aria-hidden="true"><Photo p={p} />{p.offer_price ? <b className="tag">Oferta</b> : p.is_new ? <b className="tag soft">Nuevo</b> : null}</Link>
    <div className="card-body">
      <p className="brand">{p.brand}</p><h3><Link to={`/producto/${p.slug}`}>{p.name}</Link></h3><p className="meta">{meta || '\u00a0'}</p>
      {now == null ? <p className="price ask">{availability(p).t}</p> : <>
        <p className="price"><Money v={now} />{now < p.price_retail! && <s><Price v={p.price_retail!} /></s>}</p>
        <p className={now < p.price_retail! ? 'price-note save' : 'price-note'}>{now < p.price_retail! ? <>Ahorrás {money(p.price_retail! - now)}<i> c/u</i></> : 'Precio por unidad'}</p>
        <dl className={a == null ? 'mini one' : 'mini'}><div className={sum.tier === 2 ? 'on' : ''}><dt>Desde 3</dt><dd><Price v={w!} /></dd></div>{a != null && <div className={sum.tier === 3 ? 'on' : ''}><dt>Desde 6</dt><dd><Price v={a} /></dd></div>}</dl></>}
      {(now != null || p.stock !== 0) && <Avail p={p} />}
      {!buyable(p) ? <Consult p={p} />
        : q ? <Qty value={q} onChange={n => setQty(p.slug, n)} max={p.stock} label={title(p)} />
        : <button className="btn small" onClick={e => add(p, 1, e.currentTarget)}><Icon n="plus" />Agregar</button>}
    </div></article>
}
/** Carrusel nativo con flechas y teclado. */
export function Rail({ children, label, className = '' }: { children: ReactNode; label: string; className?: string }) {
  const r = useRef<HTMLDivElement>(null), [s, set] = useState({ at: 0, size: 1 }), go = (d: number) => r.current?.scrollBy({ left: d * r.current.clientWidth * .85, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const read = () => { const e = r.current; if (e) set({ at: e.scrollLeft / Math.max(1, e.scrollWidth - e.clientWidth), size: e.clientWidth / e.scrollWidth }) }
  useEffect(() => { const o = new ResizeObserver(read); o.observe(r.current!); return () => o.disconnect() }, [])
  return <div className={'rail-wrap ' + className}><div className="rail" ref={r} onScroll={read} tabIndex={0} role="region" aria-label={label} onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(1) } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) } }}>{children}</div>
    {s.size < .99 && <div className="rail-nav"><span aria-hidden="true"><i style={{ width: s.size * 100 + '%', left: Math.min(1, Math.max(0, s.at)) * (1 - s.size) * 100 + '%' }} /></span><button onClick={() => go(-1)} disabled={s.at < .01} aria-label="Anteriores"><Icon n="left" /></button><button onClick={() => go(1)} disabled={s.at > .99} aria-label="Siguientes"><Icon n="right" /></button></div>}</div>
}
/** El arco del logo como barra de progreso: la estrella avanza hacia cada beneficio. */
const ARC = 'M14 92C70 8 226 -6 306 92'
export function TierArc({ units, note = true }: { units: number; note?: boolean }) {
  const { adv } = useStore(), top = adv ? 6 : 3, f = Math.min(units, top) / top * 100, t = tierFor(units, adv), next = nextStep(units, adv)
  return <div className="arc" role="progressbar" aria-label="Progreso hacia el próximo beneficio" aria-valuemin={0} aria-valuemax={top} aria-valuenow={Math.min(units, top)} aria-valuetext={next}>
    <svg viewBox="0 0 320 112" aria-hidden="true"><path className="arc-bg" d={ARC} pathLength={100} /><path className="arc-fg" d={ARC} pathLength={100} style={{ strokeDasharray: `${f} 200` }} />
      {(adv ? [50, 100] : [100]).map((x, i) => <circle key={x} r="5" className={t >= i + 2 ? 'dot on' : 'dot'} style={{ offsetPath: `path("${ARC}")`, offsetDistance: x + '%' }} />)}
      <path className="arc-star" d="M0-15Q1-1 15 0Q1 1 0 15Q-1 1-15 0Q-1-1 0-15Z" style={{ offsetPath: `path("${ARC}")`, offsetDistance: f + '%', offsetRotate: '0deg' }} /></svg>
    <div className="arc-legend">{tiers(adv).map(x => <span key={x.tier} className={t === x.tier && units ? 'on' : ''}><b>{x.range}</b>{x.name}</span>)}</div>
    {note && <div className="arc-note" aria-live="polite">{t === 2 && <strong key={t}><Star /><span>¡Desbloqueaste el precio mayorista!</span></strong>}<p>{next}</p></div>}</div>
}
export function useDialog(open: boolean, close: () => void) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return { ref, onCancel: (e: React.SyntheticEvent) => { e.preventDefault(); close() }, onClick: (e: React.MouseEvent) => { if (e.target === ref.current) close() } }
}
