import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Originals } from '../components/original.tsx'
import { Avail, Card, Consult, Icon, Logo, Money, Price, Photo, Qty, Rail, Star, Thumb, TierArc, WaButton, useWa } from '../components/ui.tsx'
import { IS_PREVIEW } from '../lib/api.ts'
import { zone } from '../lib/content.ts'
import { tierName, tiers, totals, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import { HOME } from '../lib/seo.ts'
import type { Content, Product } from '../lib/types.ts'
import { asset, buyable, money, newest, plural, safeUrl, title } from '../lib/util.ts'
import { PRICE } from './catalog.tsx'
import { turn } from '../lib/local.ts'
import { useMeta } from './product.tsx'
import { Cine, scenes } from './cine.tsx'

function Hero() {
  const { content: { banners: all, home }, products, adv } = useStore(), box = useRef<HTMLDivElement>(null), [i, setI] = useState(0), [hold, setHold] = useState(false)
  // El banner de ingresos aparece solo si hay perfumes marcados como nuevos.
  const banners = all.filter(b => b.extra !== 'nuevos' || products.some(p => p.is_new)), n = banners.length
  const [play, setPlay] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), fresh = newest(products, home.new_order).slice(0, 3), run = play && !hold && n > 1
  const go = (k: number) => { const b = box.current; b?.scrollTo({ left: ((k + n) % n) * b.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, pick = (k: number) => { setPlay(false); go(k) }
  // Solo avanza por su cuenta mientras el banner está a la vista; si la persona lo desliza o lo elige, deja de moverse.
  useEffect(() => { if (!run) return; const t = setInterval(() => { const b = box.current; if (b && !document.hidden && b.getBoundingClientRect().bottom > 160) go(i + 1) }, 7000); return () => clearInterval(t) }, [run, i])
  return <section className="hero" aria-roledescription="carrusel" aria-label="Destacados" onPointerEnter={e => { if (e.pointerType === 'mouse') setHold(true) }} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
    <div className="slides" ref={box} onTouchMove={() => setPlay(false)} onWheel={e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) setPlay(false) }} onScroll={e => { const k = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (k !== i) setI(k) }}>{banners.map((b, k) => { const H = k ? 'h2' : 'h1', pic = turn([b, ...b.more?.filter(m => m.image) ?? []]); return <div className={`slide s${k % 3} ${b.dark ? 'dark' : ''} ${k === i ? 'on' : ''}`} key={k} role="group" aria-label={`${k + 1} de ${n}`} inert={k !== i}>
      <picture><source media="(max-width: 1000px)" srcSet={asset(pic.image_mobile || pic.image)} /><img src={asset(pic.image)} alt="" width={2400} height={1000} fetchPriority={k ? 'low' : 'high'} loading={k ? 'lazy' : 'eager'} /></picture>
      <div className="wrap"><div className="hero-text"><H>{b.title}</H><p>{b.text}</p>
        {b.extra === 'escala' && <ol className={adv ? 'hero-scale' : 'hero-scale two'} aria-label="Precio según la cantidad total de perfumes">{tiers(adv).map(x => <li key={x.tier}><b>{x.range}</b>{x.name}</li>)}</ol>}
        {b.extra === 'nuevos' && fresh.length > 0 && <ul className="hero-new" aria-label="Nuevos ingresos">{fresh.map(p => <li key={p.slug}><Link to={`/producto/${p.slug}`}>{p.name}</Link></li>)}</ul>}
        <div className="row">{b.buttons.map((x, j) => <Link key={j} className={j ? 'btn line' : 'btn'} to={x.to}>{x.label}</Link>)}</div></div></div>
      {(pic.ai || pic.image.startsWith('img/hero-')) && <small className="hero-illus">Imagen ilustrativa</small>}</div> })}</div>
    {n > 1 && <div className={`hero-nav ${banners[i]?.dark ? 'dark' : ''} ${run ? 'run' : ''}`}><button className="hero-arrow" onClick={() => pick(i - 1)} aria-label="Banner anterior"><Icon n="left" /></button>{banners.map((_, k) => <button key={k} className={k === i ? 'pip on' : 'pip'} onClick={() => pick(k)} aria-label={`Ver banner ${k + 1}`} aria-current={k === i} />)}<button className="hero-arrow" onClick={() => pick(i + 1)} aria-label="Banner siguiente"><Icon n="right" /></button><button onClick={() => setPlay(v => !v)} aria-label={play ? 'Pausar los banners' : 'Reanudar los banners'}><Icon n={play ? 'pause' : 'play'} /></button></div>}
  </section>
}
const PERKS = [['seal', '100% originales', 'Mirá cómo comprobarlo'], ['layers', 'Mayorista desde 3 unidades', 'Combinás modelos y marcas'], ['truck', 'Envíos nacionales', 'A cotizar, o retiro en Zona Sur'], ['years', 'Más de 2 años de trayectoria', 'Atención personal']]

function Simulator({ list }: { list: Product[] }) {
  const { content: { home }, add, setCartOpen, lines, sum, adv } = useStore(), [on, setOn] = useState(() => list.slice(0, 3).map(p => p.slug)), pick = list.filter(p => on.includes(p.slug)), u = pick.length, { tier, retail, total, savings } = totals(pick.map(product => ({ product, qty: 1 })), adv)
  // Lo que pasa de verdad si se agrega esta combinación al carrito que ya existe: cuenta el total de unidades.
  const merged = new Map(lines.map(l => [l.product.slug, l])); pick.forEach(p => { const q = (merged.get(p.slug)?.qty ?? 0) + 1; merged.set(p.slug, { product: p, qty: p.stock == null ? q : Math.min(q, p.stock) }) }); const next = totals([...merged.values()], adv)
  const toggle = (slug: string) => setOn(v => v.includes(slug) ? v.length > 1 ? v.filter(x => x !== slug) : v : [...v, slug])
  // El selector de cantidad suma el próximo perfume libre o saca el último elegido.
  const setU = (n: number) => { const k = Math.max(1, Math.min(list.length, n || 1)); setOn(v => k <= v.length ? v.slice(0, k) : [...v, ...list.map(p => p.slug).filter(x => !v.includes(x)).slice(0, k - v.length)]) }
  return <section className="wine sim" id="mayorista"><div className="wrap"><div className="sim-text"><h2>{home.wholesale_title}</h2><p>{home.wholesale_text}</p><TierArc units={u} /></div>
    <div className="sim-box"><div className="sim-head"><p><b>Probalo acá</b>Tocá los perfumes para sumarlos o sacarlos.</p><Qty value={u} onChange={setU} max={list.length} label="perfumes en el ejemplo" /></div>
      <p className="sim-tier" aria-live="polite"><b>Precio {tierName(tier).toLowerCase()}</b> por unidad</p>
      <ul>{list.map(p => { const y = on.includes(p.slug); return <li key={p.slug}><button aria-pressed={y} onClick={() => toggle(p.slug)}><span className="sim-pic"><Thumb p={p} /><Icon n={y ? 'check' : 'plus'} /></span><span>{p.name}</span><b><Money v={unitPrice(p, tier)!} /></b></button></li> })}</ul>
      <dl aria-live="polite"><div><dt>A precio minorista</dt><dd className={total < retail ? 'cut' : ''}><Money v={retail} /></dd></div><div className={total < retail ? 'save' : ''}><dt>Ahorrás</dt><dd><Money v={savings} /></dd></div><div className="big"><dt>Pagás por {plural(u)}</dt><dd><Money v={total} /></dd></div></dl>
      {sum.units > 0 && <p className="sim-cart" aria-live="polite"><Icon n="bag" /><span>Este ejemplo no incluye lo que ya tenés en el carrito ({plural(sum.units)}). Si {u === 1 ? 'lo' : 'los'} agregás, tu pedido queda en <b>{plural(next.units)} a precio {tierName(next.tier).toLowerCase()}: {money(next.total)}</b>.</span></p>}
      <button className="btn wide" onClick={() => { pick.forEach(p => add(p)); setCartOpen(true) }}>{u === 1 ? 'Agregar este perfume' : `Agregar estos ${u} perfumes`}</button></div></div></section>
}
const steps = (adv: boolean) => [['Elegí tus perfumes', 'Combiná marcas y modelos como quieras.'], ['El precio baja solo', adv ? 'Con 3 pasás a mayorista. Con 6, a nuestro mejor precio.' : 'Con 3 perfumes, todo el pedido pasa a mayorista.'], ['Envianos el pedido', 'Se arma un mensaje de WhatsApp con todo el detalle.'], ['Coordinamos pago y entrega', 'Transferencia, efectivo, Mercado Pago o tarjeta con link de pago.']]
const HowTo = () => { const { adv } = useStore(); return <section className="how" id="como-comprar"><div className="wrap"><h2>Cómo comprar</h2><ol>{steps(adv).map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol><Link className="btn" to="/catalogo">Armá tu pedido</Link></div></section> }
/** Precio de un recién llegado, con la tarifa que ya tiene el pedido en curso. */
function NewPrice({ p }: { p: Product }) {
  const { sum } = useStore(), now = unitPrice(p, sum.tier)
  return now == null ? <span className="new-price">{p.stock === 0 ? '' : 'Consultar precio'}</span> : <span className="new-price"><Money v={now} /> <small>c/u</small>{now < p.price_retail! && <s><Price v={p.price_retail!} /></s>}</span>
}
function Fresh({ list: [hot, ...rest] }: { list: Product[] }) {
  const { add, qtyOf, sum } = useStore(), q = qtyOf(hot.slug), full = (p: Product) => p.stock != null && qtyOf(p.slug) >= p.stock
  return <section className="wrap sec fresh" id="novedades"><h2>Recién llegados</h2>
    <div className={rest.length ? 'fresh-grid' : 'fresh-grid solo'}><article className="fresh-hot"><Link to={`/producto/${hot.slug}`} className="fresh-pic" tabIndex={-1} aria-hidden="true"><Photo p={hot} /></Link>
      <div><p className="brand">{hot.brand}</p><h3><Link to={`/producto/${hot.slug}`}>{hot.name}</Link></h3>{hot.description && <p className="fresh-desc">{hot.description}</p>}<NewPrice p={hot} />{hot.price_retail != null && sum.tier === 1 && <p className="fresh-may">Desde 3 perfumes, <b>{money(unitPrice(hot, 2)!)}</b></p>}<Avail p={hot} />
        {buyable(hot) ? <button className="btn small" disabled={full(hot)} onClick={e => add(hot, 1, e.currentTarget)}><Icon n="plus" />{q ? `Agregar otro (${q})` : 'Agregar'}</button> : hot.stock === 0 ? <button className="btn small" disabled>Sin stock</button> : <Consult p={hot} />}</div></article>
      {rest.length > 0 && <ul>{rest.slice(0, 5).map(p => { const n = qtyOf(p.slug); return <li key={p.slug}><Link to={`/producto/${p.slug}`}><span className="thumb"><Thumb p={p} /></span><span className="fresh-name"><small>{p.brand}</small><b>{p.name}</b><Avail p={p} /></span><NewPrice p={p} /></Link>
        {buyable(p) ? <button className={n ? 'plus on' : 'plus'} disabled={full(p)} onClick={e => add(p, 1, e.currentTarget)} aria-label={n ? `Agregar otro ${title(p)}, ya tenés ${n}` : `Agregar ${title(p)}`}>{n || <Icon n="plus" />}</button> : p.stock === 0 ? <button className="plus" disabled aria-label={`${title(p)}, sin stock`}><Icon n="plus" /></button> : <WaButton className="plus ask" text={`Hola, MURI. Quiero consultar por ${title(p)}.`}><span className="sr">Consultar por {title(p)}</span></WaButton>}</li> })}</ul>}</div>
    <Link className="btn ghost" to="/catalogo?ver=nuevos">Ver novedades</Link></section>
}
const UNSURE = 'No sé', SKIP = 'Prefiero no decirlo'
const ASK: { k: string; q: string; /** Si compra para revender, se pregunta por su clientela. */ r?: string; o: string[] }[] = [
  { k: 'Para quién', q: '¿Para quién es?', o: ['Para mí', 'Para regalar', 'Para revender', UNSURE] },
  { k: 'Ocasión', q: '¿Cuándo se usaría?', r: '¿Para qué momento te compran más?', o: ['Todos los días', 'De noche', 'Ocasión especial', UNSURE] },
  { k: 'Aroma', q: '¿Qué aromas te gustan?', r: '¿Qué aromas te piden más?', o: ['Dulces', 'Frescos', 'Florales', 'Amaderados', 'Especiados', UNSURE] },
  { k: 'Presupuesto', q: '¿Tenés un presupuesto?', o: [...PRICE.map(p => p[1]), SKIP] }]
function Advice() {
  const { content: { home } } = useStore(), [a, setA] = useState<string[]>([]), [at, setAt] = useState(0), head = useRef<HTMLHeadingElement>(null), done = at >= ASK.length, resale = a[0] === 'Para revender', step = at < ASK.length ? { ...ASK[at], q: resale && ASK[at].r || ASK[at].q } : ASK[0], wa = useWa()
  const go = (n: number) => { setAt(n); requestAnimationFrame(() => head.current?.focus({ preventScroll: true })) }
  // Al cambiar una respuesta desde el resumen, las demás ya están: vuelve directo al resumen.
  const choose = (x: string) => { const v = [...a]; v[at] = x; setA(v); const n = ASK.findIndex((_, i) => !v[i]); go(n < 0 ? ASK.length : n) }
  const msg = ['Hola, MURI. Quiero que me ayuden a elegir.', '', ...ASK.flatMap(({ k }, i) => !a[i] || a[i] === SKIP ? [] : [`• ${k}${resale && ASK[i].r ? ' de mis clientes' : ''}: ${a[i] === UNSURE ? 'todavía no sé' : a[i].toLowerCase()}`]), '', '¿Qué me recomiendan?'].join('\n')
  if (!wa.on) return null
  return <section className="wrap advice" id="asesoramiento"><div className="adv-text"><h2>{home.advice_title}</h2><p>{home.advice_text}</p></div>
    <div className="adv-box"><div className="adv-top"><span>{done ? 'Tu consulta' : at === 3 ? 'Opcional, por perfume' : `Pregunta ${at + 1} de 3`}</span><span className="adv-pips" aria-hidden="true">{[0, 1, 2].map(i => <i key={i} className={a[i] ? 'on' : i === at ? 'now' : ''}><Star /></i>)}</span></div>
      <h3 ref={head} tabIndex={-1}>{done ? 'Esto es lo que nos contás' : step.q}</h3>
      {done ? <><dl>{ASK.map(({ k }, i) => <div key={k}><dt>{k}</dt><dd>{a[i]}</dd><button className="link" onClick={() => go(i)} aria-label={`Cambiar ${k.toLowerCase()}`}>Cambiar</button></div>)}</dl>
        <WaButton className="btn wide" text={msg}>Enviar por WhatsApp</WaButton><p className="hint">{!wa.ok ? 'Demostración: falta cargar el número de WhatsApp.' : 'Te responde una persona. No guardamos tus respuestas.'}</p><button className="link adv-reset" onClick={() => { setA([]); go(0) }}>Empezar de nuevo</button></>
        : <><div className="adv-opts" role="group" aria-label={step.q}>{step.o.map(x => <button key={x} className={a[at] === x ? 'on' : ''} aria-pressed={a[at] === x} onClick={() => choose(x)}>{x}{a[at] === x && <Icon n="check" />}</button>)}</div>
          {at > 0 && <button className="link adv-back" onClick={() => go(at - 1)}><Icon n="left" />Volver</button>}</>}</div></section>
}
/** Un solo aviso discreto por sección, únicamente en la demostración. */
const Shot = ({ m }: { m: { image: string; label: string; url?: string } }) => { const u = safeUrl(m.url ?? ''), body = <><img src={asset(m.image)} alt={m.label} loading="lazy" />{u && <i><Icon n="play" /></i>}{m.label && <figcaption>{m.label}</figcaption>}</>; return <figure className="shot">{u ? <a href={u} target="_blank" rel="noopener noreferrer" aria-label={`${m.label || 'Contenido'}, se abre en otra pestaña`}>{body}</a> : body}</figure> }

const hasProof = (c: Content) => !!(safeUrl(c.settings.instagram_url) || safeUrl(c.settings.mercadolibre_url) || c.testimonials.some(t => t.ok && (t.text || t.image)))
function About() {
  const { content } = useStore(), { home, stats: all } = content, stats = all.filter(x => x.value.trim() && x.label.trim()), face = home.founder_photo, [first, ...others] = stats, shown = face ? stats : others
  const media = [...home.business_photo ? [{ image: home.business_photo, label: 'Nuestro depósito' }] : [], ...home.media ?? []].filter(m => m.image)
  return <section className="about" id="nosotros"><div className="wrap">
    {face ? <img className="about-face" src={asset(face)} alt="Thiago, de MURI Perfumería" loading="lazy" /> : <div className="about-sign"><svg viewBox="0 0 320 112" aria-hidden="true"><path d="M14 92C70 8 226 -6 306 92" /><path className="s" d="M306 74Q307 91 324 92Q307 93 306 110Q305 93 288 92Q305 91 306 74Z" /></svg>{first ? <p><b>{first.value}</b>{first.label}</p> : <Logo />}</div>}
    <div className="about-text"><h2>{home.about_title}</h2><p>{home.about_text}</p>{shown.length > 0 && <dl>{shown.map(x => <div key={x.label}><dt>{x.label}</dt><dd>{x.value}</dd></div>)}</dl>}
      <ul>{(home.about_points ?? []).filter(x => x.trim()).map(x => <li key={x}><Icon n="check" />{x}</li>)}</ul><WaButton className="btn" text="Hola, MURI. Quiero que me asesoren.">Hablar con nosotros</WaButton></div>
    {media.length > 0 && <div className="shots">{media.slice(0, 6).map((m, i) => <Shot key={i} m={m} />)}</div>}</div></section>
}
/** Mercado Libre, Instagram y testimonios: cada parte aparece solo con datos reales cargados. */
function Proof() {
  const { content } = useStore(), { home, settings: s, testimonials } = content, ig = safeUrl(s.instagram_url), ml = safeUrl(s.mercadolibre_url), pics = home.instagram_images.filter(x => x.image).slice(0, 6), quotes = testimonials.filter(t => t.ok && (t.text || t.image))
  const facts = s.ml_confirmed ? [[s.ml_sales, 'ventas concretadas'], [s.ml_reputation, 'reputación']].filter(x => x[0].trim()) : []
  if (!hasProof(content)) return null
  return <section className="wrap proof" id="experiencias">
    {(ml || ig) && <><h2>Conocenos antes de comprar</h2><div className="chan">
      {ml && <article id="mercado-libre"><h3>Mercado Libre</h3><p>Mirá nuestro perfil y las opiniones de quienes ya compraron.</p>{facts.length > 0 && <dl>{facts.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>}<a className="btn ghost" href={ml} target="_blank" rel="noopener noreferrer">Ver perfil</a></article>}
      {ig && <article className="wine" id="instagram"><h3>{home.instagram_title}</h3><p>{home.instagram_text}</p>{pics.length > 0 && <div className="shots">{pics.map((m, i) => <Shot key={i} m={m} />)}</div>}<a className="btn cream" href={ig} target="_blank" rel="noopener noreferrer">Ver Instagram</a></article>}</div></>}
    {quotes.length > 0 && <div className="quotes-box"><h2>Lo que cuentan quienes compraron</h2><Rail label="Experiencias de clientes" className="quotes">{quotes.map((t, i) => <figure key={i}>{t.image && <img src={asset(t.image)} alt={`Captura de ${t.name}`} loading="lazy" />}{t.text && <blockquote>{t.text}</blockquote>}<figcaption><b>{t.name}</b>{t.source}</figcaption></figure>)}</Rail></div>}</section>
}
/** El mapa se carga al acercarse y solo si Google responde; si está bloqueado queda la zona escrita y el enlace. */
function ZoneMap({ q }: { q: string }) {
  const box = useRef<HTMLDivElement>(null), [st, setSt] = useState<'wait' | 'on' | 'off'>(IS_PREVIEW ? 'off' : 'wait'), src = `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=13&hl=es-419&output=embed`
  useEffect(() => {
    if (IS_PREVIEW) return
    const c = new AbortController(); let t = 0
    const o = new IntersectionObserver(e => { if (!e.some(x => x.isIntersecting)) return; o.disconnect(); t = window.setTimeout(() => c.abort('lento'), 7000); fetch(src, { mode: 'no-cors', credentials: 'omit', signal: c.signal }).then(() => setSt('on'), () => { if (c.signal.reason !== 'fin') setSt('off') }).finally(() => clearTimeout(t)) }, { rootMargin: '400px' })
    o.observe(box.current!); return () => { o.disconnect(); clearTimeout(t); c.abort('fin') }
  }, [src])
  return <div className="map" ref={box}>{st === 'on' ? <iframe title={`Mapa de la zona: ${q}`} src={src} referrerPolicy="no-referrer-when-downgrade" /> : <div className="map-off"><Icon n="pin" /><b>{q.split(',')[0]}</b><span>{q.split(',').slice(1).join(',').trim()}</span>{st === 'off' && <small>{IS_PREVIEW ? 'El mapa no se puede mostrar en esta vista previa. ' : 'No pudimos mostrar el mapa acá. '}Podés abrir la zona en Google Maps.</small>}</div>}</div>
}
function Delivery() {
  const { content: { settings: s } } = useStore(), q = zone(s.map_query)
  return <section className="ship" id="envios"><div className="wrap"><div><h2>Cómo te llega</h2><ol>{[['truck', 'Envíos al interior', s.shipping_text + (s.carrier_ok && s.carrier?.trim() ? ` Transportista: ${s.carrier.trim()}.` : '')], ['bolt', 'Envío en el día', s.sameday_text], ['pin', 'Retiro en Remedios de Escalada', s.pickup_text]].map(([i, t, d]) => <li key={t}><Icon n={i} /><h3>{t}</h3><p>{d}</p></li>)}</ol></div>
    <div className="zone" id="ubicacion"><ZoneMap q={q} /><p>Es la zona aproximada. La dirección exacta te la pasamos por WhatsApp al coordinar el retiro.</p><div className="row"><WaButton className="btn small" text="Hola, MURI. Quiero coordinar un retiro en Remedios de Escalada.">Coordinar retiro</WaButton><a className="btn ghost small" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer">Abrir en Google Maps</a></div></div></div></section>
}

export function Home() {
  const { products, categories, content: { home, faqs } } = useStore()
  useMeta(HOME)
  const best = products.filter(p => p.bestseller), fresh = newest(products, home.new_order), sim = [...best, ...products].filter((p, i, a) => a.indexOf(p) === i && buyable(p) && (p.price_retail ?? 0) > 0).slice(0, 6)
  // Descubrimiento: los destacados que elige el dueño (sin decir que son los más vendidos) o, si no eligió, un perfume por marca.
  const picked = products.filter(p => p.featured && buyable(p)), curated = picked.length >= 3
  const some = curated ? picked.slice(0, 12) : products.filter((p, i) => buyable(p) && products.findIndex(x => x.brand === p.brand && buyable(x)) === i).slice(0, 8)
  const count = new Map<string, number>(); products.forEach(p => count.set(p.brand, (count.get(p.brand) ?? 0) + 1))
  // Las marcas y la categoría con más perfumes van primero.
  const brands = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), cats = categories.map((c, i) => ({ c, i, n: products.filter(p => p.category === c.slug).length })).sort((a, b) => b.n - a.n)
  const show = scenes(products)
  // Portada animada si hay frascos recortados de perfumes a la venta; si no, los banners editables.
  return <>{show.length ? <Cine list={show} /> : <Hero />}
    <ul className="wrap perks">{PERKS.map(([i, t, d]) => <li key={t}><Icon n={i} /><b>{i === 'years' || i === 'seal' ? <Link to={i === 'seal' ? '/#originales' : '/#nosotros'}>{t}</Link> : t}</b><span>{d}</span></li>)}</ul>
    <section className="cats" aria-label="Categorías" style={{ '--n': Math.max(1, cats.length - 1) } as React.CSSProperties}>{cats.map(({ c, n, i }, k) => { const own = home.cat_images?.filter(x => x.slug === c.slug && x.image) ?? [], pic = own.length ? turn(own) : { image: i % 2 ? 'img/cat-disenador.webp' : 'img/cat-arabes.webp', ai: false }; return <Link key={c.slug} to={`/catalogo/${c.slug}`} className={`cat ${i % 2 ? '' : 'dark'} ${k ? '' : 'lead'}`}><img src={asset(pic.image)} alt="" loading="lazy" />{(pic.ai || pic.image.startsWith('img/cat-')) && <small className="cat-illus">Imagen ilustrativa</small>}<span><b>{c.name}</b><em>{plural(n)}</em><i>Ver todos<Icon n="right" /></i></span></Link> })}</section>
    <section className="brands" aria-labelledby="t-marcas"><div className="wrap"><h2 id="t-marcas">Comprá por marca</h2><ul>{brands.map(([b, n]) => <li key={b}><Link to={`/catalogo?marca=${encodeURIComponent(b)}`}>{b}<small> {n}<span className="sr"> {n === 1 ? 'perfume' : 'perfumes'}</span></small></Link></li>)}</ul></div></section>
    {best.length > 0 && <section className="wrap sec" id="mas-elegidos"><div className="head"><h2>Los más elegidos</h2><Link to="/catalogo?ver=vendidos">Ver todos</Link></div>
      <Rail label="Más vendidos">{best.map(p => <Card key={p.slug} p={p} />)}<Link className="rail-end" to="/catalogo"><Star /><b>Ver todo el catálogo</b>{plural(products.length)}</Link></Rail></section>}
    {(curated || !best.length) && some.length >= 3 && <section className="wrap sec" id="del-catalogo"><div className="head"><h2>{curated ? 'Fragancias destacadas' : 'Explorá el catálogo'}</h2><Link to={curated ? '/catalogo?ver=destacados' : '/catalogo'}>Ver {curated ? 'todas' : 'todos'}</Link></div>
      <Rail label={curated ? 'Fragancias destacadas' : 'Un perfume de cada marca'}>{some.map(p => <Card key={p.slug} p={p} />)}<Link className="rail-end" to="/catalogo"><Star /><b>Ver todo el catálogo</b>{plural(products.length)}</Link></Rail></section>}
    {sim.length >= 6 && <Simulator list={sim} />}
    <HowTo />
    {fresh.length > 0 && <Fresh list={fresh} />}
    <Originals brands={brands.map(x => x[0])} />
    <Advice />
    <About />
    <Proof />
    <Delivery />
    <section className="wrap faq" id="preguntas"><div><h2>Preguntas frecuentes</h2><p>¿Te quedó una duda? Respondemos personalmente.</p><WaButton className="btn ghost" text="Hola, MURI. Tengo una consulta.">Preguntar por WhatsApp</WaButton></div><div>{faqs.map((f, i) => <details key={i} name="faq" open={!i}><summary>{f.q}<Icon n="plus" /></summary><p>{f.a}</p></details>)}</div></section>
  </>
}
