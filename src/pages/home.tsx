import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Icon, Logo, Money, Pending, Photo, Qty, Rail, Star, TierArc, WaButton, photo } from '../components/ui.tsx'
import { IS_DEMO, IS_PREVIEW } from '../lib/api.ts'
import { tierFor, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import type { Product } from '../lib/types.ts'
import { asset, buyable, money, plural, safeUrl } from '../lib/util.ts'
import { useMeta } from './product.tsx'

const SCALE = [['1 a 2', 'Minorista'], ['3 a 5', 'Mayorista'], ['6 o más', 'Mayorista avanzado']]
function Hero() {
  const { content: { banners }, products } = useStore(), box = useRef<HTMLDivElement>(null), [i, setI] = useState(0), [hold, setHold] = useState(false), n = banners.length
  const [play, setPlay] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), fresh = products.filter(p => p.is_new).slice(0, 3), run = play && !hold && n > 1
  const go = (k: number) => { const b = box.current; b?.scrollTo({ left: ((k + n) % n) * b.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, pick = (k: number) => { setPlay(false); go(k) }
  // Solo avanza por su cuenta mientras el banner está a la vista; si la persona lo desliza o lo elige, deja de moverse.
  useEffect(() => { if (!run) return; const t = setInterval(() => { const b = box.current; if (b && !document.hidden && b.getBoundingClientRect().bottom > 160) go(i + 1) }, 7000); return () => clearInterval(t) }, [run, i])
  return <section className="hero" aria-roledescription="carrusel" aria-label="Destacados" onPointerEnter={e => { if (e.pointerType === 'mouse') setHold(true) }} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
    <div className="slides" ref={box} onTouchMove={() => setPlay(false)} onWheel={e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) setPlay(false) }} onScroll={e => { const k = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (k !== i) setI(k) }}>{banners.map((b, k) => { const H = k ? 'h2' : 'h1'; return <div className={`slide s${k % 3} ${b.dark ? 'dark' : ''} ${k === i ? 'on' : ''}`} key={k} role="group" aria-label={`${k + 1} de ${n}`} inert={k !== i}>
      <picture><source media="(max-width: 1000px)" srcSet={asset(b.image_mobile || b.image)} /><img src={asset(b.image)} alt="" width={2400} height={1000} fetchPriority={k ? 'low' : 'high'} loading={k ? 'lazy' : 'eager'} /></picture>
      <div className="wrap"><div className="hero-text"><H>{b.title}</H><p>{b.text}</p>
        {b.extra === 'escala' && <ol className="hero-scale" aria-label="Precio según la cantidad total de perfumes">{SCALE.map(([q, t]) => <li key={q}><b>{q}</b>{t}</li>)}</ol>}
        {b.extra === 'nuevos' && fresh.length > 0 && <ul className="hero-new" aria-label="Nuevos ingresos">{fresh.map(p => <li key={p.slug}><Link to={`/producto/${p.slug}`}>{p.name}</Link></li>)}</ul>}
        <div className="row">{b.buttons.map((x, j) => <Link key={j} className={j ? 'btn line' : 'btn'} to={x.to}>{x.label}</Link>)}</div></div></div>
      {b.image.startsWith('img/hero-') && <small className="hero-illus">Imagen ilustrativa provisoria</small>}</div> })}</div>
    {n > 1 && <div className={`hero-nav ${banners[i]?.dark ? 'dark' : ''} ${run ? 'run' : ''}`}><button className="hero-arrow" onClick={() => pick(i - 1)} aria-label="Banner anterior"><Icon n="left" /></button>{banners.map((_, k) => <button key={k} className={k === i ? 'pip on' : 'pip'} onClick={() => pick(k)} aria-label={`Ver banner ${k + 1}`} aria-current={k === i} />)}<button className="hero-arrow" onClick={() => pick(i + 1)} aria-label="Banner siguiente"><Icon n="right" /></button><button onClick={() => setPlay(v => !v)} aria-label={play ? 'Pausar los banners' : 'Reanudar los banners'}><Icon n={play ? 'pause' : 'play'} /></button></div>}
  </section>
}
const PERKS = [['seal', 'Perfumes originales', 'Árabes y de diseñador'], ['layers', 'Mayorista desde 3 unidades', 'Combinás modelos y marcas'], ['truck', 'Envíos a todo el país', 'O retiro en Zona Sur'], ['years', 'Más de 2 años de trayectoria', 'Atención personal']]

function Simulator({ list }: { list: Product[] }) {
  const { content: { home }, add, setCartOpen } = useStore(), [on, setOn] = useState(() => list.slice(0, 3).map(p => p.slug)), pick = list.filter(p => on.includes(p.slug)), u = pick.length, tier = tierFor(u)
  const retail = pick.reduce((s, p) => s + p.price_retail!, 0), total = pick.reduce((s, p) => s + unitPrice(p, tier)!, 0)
  const toggle = (slug: string) => setOn(v => v.includes(slug) ? v.length > 1 ? v.filter(x => x !== slug) : v : [...v, slug])
  // El selector de cantidad suma el próximo perfume libre o saca el último elegido.
  const setU = (n: number) => { const k = Math.max(1, Math.min(list.length, n || 1)); setOn(v => k <= v.length ? v.slice(0, k) : [...v, ...list.map(p => p.slug).filter(x => !v.includes(x)).slice(0, k - v.length)]) }
  return <section className="wine sim" id="mayorista"><div className="wrap"><div className="sim-text"><h2>{home.wholesale_title}</h2><p>{home.wholesale_text}</p><TierArc units={u} /></div>
    <div className="sim-box"><div className="sim-head"><p><b>Probalo acá</b>Tocá los perfumes para sumarlos o sacarlos.</p><Qty value={u} onChange={setU} max={list.length} label="perfumes en el ejemplo" /></div>
      <ul>{list.map(p => { const y = on.includes(p.slug); return <li key={p.slug}><button aria-pressed={y} onClick={() => toggle(p.slug)}><span className="sim-pic"><img src={asset(photo(p))} alt="" loading="lazy" width={160} height={192} /><Icon n={y ? 'check' : 'plus'} /></span><span>{p.name}</span><b>{y ? <Money v={unitPrice(p, tier)!} /> : money(p.price_retail!)}</b></button></li> })}</ul>
      <dl aria-live="polite"><div><dt>Precio minorista</dt><dd className={total < retail ? 'cut' : ''}><Money v={retail} /></dd></div><div className={total < retail ? 'save' : ''}><dt>Ahorrás</dt><dd><Money v={retail - total} /></dd></div><div className="big"><dt>Pagás por {plural(u)}</dt><dd><Money v={total} /></dd></div></dl>
      <button className="btn wide" onClick={() => { pick.forEach(p => add(p)); setCartOpen(true) }}>{u === 1 ? 'Agregar este perfume' : `Agregar estos ${u} perfumes`}</button>
      {IS_DEMO && <p className="sim-note">Fotos ilustrativas. Los precios desde 6 unidades son provisorios.</p>}</div></div></section>
}
const STEPS = [['Elegí tus perfumes', 'Combiná marcas y modelos como quieras.'], ['El precio baja solo', 'Con 3 pasás a mayorista. Con 6, a nuestro mejor precio.'], ['Envianos el pedido', 'Se arma un mensaje de WhatsApp con todo el detalle.'], ['Coordinamos pago y entrega', 'Verificamos la disponibilidad y te confirmamos la venta.']]
const HowTo = () => <section className="how" id="como-comprar"><div className="wrap"><h2>Cómo comprar</h2><ol>{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol><Link className="btn" to="/catalogo">Armá tu pedido</Link></div></section>
const ASK: [string, string[]][] = [['Es para', ['mí', 'un regalo', 'revender']], ['Lo usaría', ['todos los días', 'de noche', 'en una ocasión especial']], ['Me gustan los perfumes', ['dulces', 'frescos', 'intensos', 'florales', 'no sé todavía']]]
function Advice() {
  const { content: { home } } = useStore(), [s, set] = useState<string[]>(['mí', 'todos los días', 'dulces'])
  const msg = `Hola, MURI. Necesito ayuda para elegir. ${ASK.map(([k], i) => i === 2 && s[2] === 'no sé todavía' ? 'Todavía no sé qué tipo de perfume me gusta' : `${k} ${s[i]}`).join('. ')}. ¿Qué me recomiendan?`
  return <section className="wrap advice" id="asesoramiento"><div><h2>{home.advice_title}</h2><p>{home.advice_text}</p>{ASK.map(([k, o], i) => <fieldset key={k}><legend>{k}…</legend>{o.map(x => <label key={x} className="chip"><input type="radio" name={'a' + i} checked={s[i] === x} onChange={() => set(v => v.map((y, j) => j === i ? x : y))} />{x}</label>)}</fieldset>)}</div>
    <div className="chat"><p className="bubble" key={msg}>{msg}</p><WaButton text={msg}>Enviar esta consulta</WaButton></div></section>
}
const Pic = ({ src, alt, label }: { src: string; alt: string; label: string }) => src ? <img src={asset(src)} alt={alt} loading="lazy" /> : <Pending>{label}</Pending>

export function Home() {
  const { products, categories, content: { home, settings: s, stats, testimonials, faqs } } = useStore()
  useMeta('MURI Perfumería', 'Perfumes árabes y de diseñador originales. Precio mayorista desde 3 unidades combinando los que quieras. Envíos a todo el país.')
  const best = products.filter(p => p.bestseller), fresh = products.filter(p => p.is_new), sim = [...best, ...products].filter((p, i, a) => a.indexOf(p) === i && buyable(p) && (p.price_retail ?? 0) > 0).slice(0, 6)
  const count = new Map<string, number>(); products.forEach(p => count.set(p.brand, (count.get(p.brand) ?? 0) + 1))
  // Las marcas y la categoría con más perfumes van primero.
  const brands = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), cats = categories.map((c, i) => ({ c, i, n: products.filter(p => p.category === c.slug).length })).sort((a, b) => b.n - a.n)
  const [hot, ...rest] = fresh, ig = safeUrl(s.instagram_url), ml = safeUrl(s.mercadolibre_url)
  const map = `https://www.google.com/maps?q=${encodeURIComponent(s.map_query)}&z=13&hl=es-419&output=embed`, mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.map_query)}`
  return <><Hero />
    <ul className="wrap perks">{PERKS.map(([i, t, d]) => <li key={t}><Icon n={i} /><b>{t}</b><span>{d}</span></li>)}</ul>
    <section className="cats" aria-label="Categorías" style={{ '--n': Math.max(1, cats.length - 1) } as React.CSSProperties}>{cats.map(({ c, n, i }, k) => <Link key={c.slug} to={`/catalogo?cat=${c.slug}`} className={`cat ${i % 2 ? '' : 'dark'} ${k ? '' : 'lead'}`}><img src={asset(i % 2 ? 'img/cat-disenador.webp' : 'img/cat-arabes.webp')} alt="" loading="lazy" /><span><b>{c.name}</b><em>{plural(n)}</em><i>Ver todos<Icon n="right" /></i></span></Link>)}</section>
    <section className="brands" aria-labelledby="t-marcas"><div className="wrap"><h2 id="t-marcas">Comprá por marca</h2><ul>{brands.map(([b, n]) => <li key={b}><Link to={`/catalogo?marca=${encodeURIComponent(b)}`} aria-label={`${b}, ${plural(n)}`}>{b}<small>{n}</small></Link></li>)}</ul></div></section>
    {best.length > 0 && <section className="wrap sec" id="mas-elegidos"><div className="head"><h2>Los más elegidos{IS_DEMO && <small>Selección provisoria</small>}</h2><Link to="/catalogo?ver=vendidos">Ver todos</Link></div>
      <Rail label="Más vendidos">{best.map(p => <Card key={p.slug} p={p} />)}<Link className="rail-end" to="/catalogo"><Star /><b>Ver todo el catálogo</b>{plural(products.length)}</Link></Rail></section>}
    {sim.length >= 6 && <Simulator list={sim} />}
    <HowTo />
    {hot && <section className="wrap sec fresh" id="novedades"><div className="head"><h2>Recién llegados</h2><Link to="/catalogo?ver=nuevos">Ver novedades</Link></div><div className="fresh-grid"><Link to={`/producto/${hot.slug}`} className="fresh-hot"><Photo p={hot} /><div><p>{hot.brand}</p><h3>{hot.name}</h3>{hot.description && <p>{hot.description}</p>}<b>{hot.price_retail ? money(unitPrice(hot, 1)!) : 'Consultar precio'}</b></div></Link>
      <ul>{rest.slice(0, 5).map(p => <li key={p.slug}><Link to={`/producto/${p.slug}`}><span className="thumb"><Photo p={p} /></span><span><small>{p.brand}</small><b>{p.name}</b></span><em>{p.price_retail ? money(unitPrice(p, 1)!) : 'Consultar'}</em></Link></li>)}</ul></div></section>}
    <Advice />
    <section className="about" id="nosotros"><div className="wrap"><div className="about-pics">{home.founder_photo || home.business_photo || IS_DEMO ? <><Pic src={home.founder_photo} alt="Fundador de MURI" label="Acá va la foto del fundador" /><Pic src={home.business_photo} alt="El depósito de MURI" label="Acá va una foto del negocio" /></> : <Logo full />}</div>
      <div><h2>{home.about_title}</h2><p>{home.about_text}</p><dl>{stats.map((x, i) => <div key={i}><dd>{x.value}</dd><dt>{x.label}</dt></div>)}</dl></div></div></section>
    {(ml || IS_DEMO) && <section className="wrap ml" id="mercado-libre"><div><h2>También nos encontrás en Mercado Libre</h2><p>Mirá nuestra reputación y las opiniones de quienes ya compraron.</p></div>
      {(s.ml_sales || s.ml_reputation) ? <dl>{s.ml_sales && <div><dd>{s.ml_sales}</dd><dt>ventas concretadas</dt></div>}{s.ml_reputation && <div><dd>{s.ml_reputation}</dd><dt>reputación</dt></div>}</dl> : <Pending>Acá van tus ventas y tu reputación reales</Pending>}
      {ml ? <a className="btn" href={ml} target="_blank" rel="noopener noreferrer">Ver la tienda</a> : <Pending>Falta el enlace</Pending>}</section>}
    {(testimonials.length > 0 || IS_DEMO) && <section className="wrap sec" id="experiencias"><div className="head"><h2>Lo que cuentan quienes compraron</h2></div>
      {testimonials.length ? <Rail label="Experiencias de clientes" className="quotes">{testimonials.map((t, i) => <figure key={i}>{t.image && <img src={asset(t.image)} alt={`Captura de ${t.name}`} loading="lazy" />}{t.text && <blockquote>{t.text}</blockquote>}<figcaption><b>{t.name}</b>{t.source}</figcaption></figure>)}</Rail>
        : <div className="quote-slots"><Pending>Testimonio de un cliente</Pending><Pending>Captura de una historia de Instagram</Pending><Pending>Foto de una compra recibida</Pending></div>}</section>}
    {(ig || IS_DEMO) && <section className="wine insta" id="instagram"><div className="wrap"><div><h2>{home.instagram_title}</h2><p>{home.instagram_text}</p>{ig ? <a className="btn cream" href={ig} target="_blank" rel="noopener noreferrer">Seguinos en Instagram</a> : <Pending>Falta el enlace a tu perfil de Instagram</Pending>}</div>
      <div className="insta-grid">{home.instagram_images.length ? home.instagram_images.slice(0, 6).map((x, i) => <figure key={i}><img src={asset(x.image)} alt={x.label} loading="lazy" />{x.label && <figcaption>{x.label}</figcaption>}</figure>) : ['Historia destacada', 'Contenido educativo', 'Novedades', 'Historia destacada', 'Consejos', 'Clientes'].map((x, i) => <Pending key={i}>{x}</Pending>)}</div></div></section>}
    <section className="wrap ship" id="envios"><h2>Cómo te llega</h2><svg viewBox="0 0 1000 150" preserveAspectRatio="none" aria-hidden="true"><path d="M20 140C200 10 760 -30 980 120" pathLength={100} /></svg><ol>{[['truck', 'Envíos a todo el país', s.shipping_text], ['bolt', 'Entregas en el día', s.sameday_text], ['pin', 'Retiro presencial', s.pickup_text]].map(([i, t, d]) => <li key={t}><Icon n={i} /><h3>{t}</h3><p>{d}</p></li>)}</ol></section>
    <section className="place" id="ubicacion"><div className="map">{IS_PREVIEW ? <div className="map-off"><Star /><b>Remedios de Escalada</b><span>El mapa de Google se activa en la web publicada; en esta vista previa está bloqueado.</span></div> : <iframe title="Mapa de Remedios de Escalada" src={map} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}</div>
      <div className="place-text"><h2>Estamos en Remedios de Escalada</h2><p>Nuestro depósito está en Zona Sur, Buenos Aires. El retiro es siempre con coordinación previa: te pasamos la dirección exacta y el horario por WhatsApp.</p><div className="row"><WaButton text="Hola, MURI. Quiero coordinar un retiro en Remedios de Escalada.">Coordinar retiro</WaButton><a className="btn ghost" href={mapLink} target="_blank" rel="noopener noreferrer">Ver la zona</a></div></div></section>
    <section className="wrap faq" id="preguntas"><div><h2>Preguntas frecuentes</h2><p>¿Te quedó una duda? Respondemos personalmente.</p><WaButton className="btn ghost" text="Hola, MURI. Tengo una consulta.">Preguntar por WhatsApp</WaButton></div><div>{faqs.map((f, i) => <details key={i} name="faq" open={!i}><summary>{f.q}<Icon n="plus" /></summary><p>{f.a}</p></details>)}</div></section>
  </>
}
