import { drawn, realPhoto } from '../lib/products.ts'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Guide } from '../components/original.tsx'
import { Avail, Card, Icon, Money, Price, Photo, Qty, Rail, Star, WaButton } from '../components/ui.tsx'
import { IS_TEST } from '../lib/api.ts'
import { nextStep, tierFor, tierName, tiers, totals, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import { MISSING, productLd, productMeta, type Meta } from '../lib/seo.ts'
import type { Product } from '../lib/types.ts'
import { asset, buyable, money, plural, title } from '../lib/util.ts'
/** La dirección canónica existe solo en producción con el dominio definitivo (la escribe el prerenderizado): acá se mantiene al navegar. */
const siteUrl = () => { try { return new URL(document.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href).origin } catch { return '' } }
export function useMeta({ title: t, description: d, path }: Meta) {
  useEffect(() => {
    document.title = t; const set = (s: string, v: string, a = 'content') => document.querySelector(s)?.setAttribute(a, v), site = siteUrl()
    set('meta[name=description]', d); set('meta[property="og:title"]', t); set('meta[property="og:description"]', d); if (site && path) { set('link[rel=canonical]', site + path, 'href'); set('meta[property="og:url"]', site + path) }
  }, [t, d, path])
}
export function NotFound() {
  useMeta(MISSING)
  // Una dirección que no existe no se ofrece a los buscadores.
  useEffect(() => { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m); return () => m.remove() }, [])
  return <div className="wrap empty tall"><h1>No encontramos esa página</h1><p>Puede que el perfume ya no esté publicado.</p><Link className="btn" to="/catalogo">Ver el catálogo</Link></div>
}
export function ProductPage() { const { slug } = useParams(), { products } = useStore(), p = products.find(x => x.slug === slug); return p ? <View key={p.slug} p={p} /> : <NotFound /> }
function View({ p }: { p: Product }) {
  const { products, categories, sum, lines, qtyOf, add, setCartOpen, adv } = useStore(), [qty, setQty] = useState(1), [img, setImg] = useState(0), t = title(p), pics = realPhoto(p) ? p.images : []
  useMeta(productMeta(p))
  // Datos estructurados con el precio y el stock de este momento; reemplazan a los del archivo, que no los traen.
  useEffect(() => { document.querySelectorAll('script[type="application/ld+json"]').forEach(x => x.remove()); if (IS_TEST) return; const s = document.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(productLd(p, siteUrl(), true)); document.head.append(s); return () => s.remove() }, [p])
  const left = p.stock == null ? null : Math.max(0, p.stock - qtyOf(p.slug)), can = buyable(p) && left !== 0, after = sum.units + (can ? qty : 0), tier = tierFor(after, adv), have = sum.units > 0 ? sum.tier : 1, now = unitPrice(p, tier), cat = categories.find(c => c.slug === p.category)
  // Lo que pasa de verdad con el pedido si se agrega esta cantidad: cuentan todos los perfumes, combinados.
  const next = now == null ? null : totals([...lines.filter(l => l.product.slug !== p.slug), { product: p, qty: qtyOf(p.slug) + qty }], adv)
  // Parecidos: familia olfativa verificada, marca, género y tipo; entre iguales, el de precio más cercano.
  const near = (x: Product) => p.price_retail && x.price_retail ? 1 - Math.min(1, Math.abs(x.price_retail - p.price_retail) / p.price_retail) : 0
  const score = (x: Product) => +(x.brand === p.brand) * 2 + +(!!p.family && x.family === p.family) * 3 + +(!!p.gender && x.gender === p.gender) + +(x.category === p.category) + near(x)
  const rel = products.filter(x => x.slug !== p.slug && buyable(x)).sort((a, b) => score(b) - score(a)).slice(0, 8), notes = [['Salida', 'Lo primero que sentís', p.notes_top], ['Corazón', 'El carácter del perfume', p.notes_heart], ['Fondo', 'Lo que queda en la piel', p.notes_base]] as const
  const facts = [['Concentración', p.concentration], ['Contenido', p.ml && `${p.ml} ml`], ['Género', p.gender], ['Familia olfativa', p.family], ['Intensidad', p.intensity], ['Duración orientativa', p.longevity]].filter(x => x[1]), hasNotes = notes.some(n => n[2].length)
  const missing = [!p.concentration && 'concentración', !p.ml && 'contenido', !p.family && 'familia olfativa'].filter(Boolean)
  return <div className="wrap product"><nav className="crumbs" aria-label="Ubicación"><Link to="/">Inicio</Link><Link to={`/catalogo/${p.category}`}>{cat?.name ?? 'Catálogo'}</Link><span>{p.name}</span></nav>
    <div className="prod-top"><div className="gallery"><div className="main-pic"><Photo p={p} n={img} eager /></div>{pics.length > 1 && <div className="thumbs">{pics.map((s, i) => <button key={s} aria-label={`Foto ${i + 1}`} aria-current={i === img} onClick={() => setImg(i)}><img src={asset(s)} alt="" width={76} height={91} loading="lazy" /></button>)}</div>}{drawn(p) && <p className="pic-note">Imagen ilustrativa. El envase puede variar.</p>}{!realPhoto(p) && <p className="pic-note">Preferimos no mostrarte una imagen que no sea la de este perfume.</p>}</div>
      <div className="buy"><Link className="brand" to={`/catalogo?marca=${encodeURIComponent(p.brand)}`}>{p.brand}</Link><h1>{p.name}</h1>{p.description && <p className="lead">{p.description}</p>}{now != null && <Avail p={p} />}
        {now != null ? <><p className="price xl"><Money v={now} />{now < p.price_retail! && <s><Price v={p.price_retail!} /></s>}<small>{tier > have ? `por unidad, si ${sum.units ? 'sumás' : 'llevás'} ${qty}` : `por unidad, ${tierName(tier).toLowerCase()}${tier > 1 ? ': ya lo tiene tu pedido' : ''}`}</small></p>
          <table className="tiers"><caption>Cuenta el total del pedido, mezclando marcas y modelos.{can && ' Se marca el precio que tendrías al agregar la cantidad elegida.'}</caption><thead><tr><th scope="col">Cantidad total</th><th scope="col">Precio c/u</th><th scope="col">Ahorro c/u</th></tr></thead><tbody>{tiers(adv).map(x => { const u = unitPrice(p, x.tier)!; return <tr key={x.tier} className={x.tier === tier ? 'on' : ''}><th scope="row">{x.range}<small>{x.name}</small></th><td><Price v={u} /></td><td>{u < p.price_retail! ? <Price v={p.price_retail! - u} /> : '—'}</td></tr> })}</tbody></table>
          {can ? <div className="buy-row"><Qty value={qty} onChange={n => setQty(Math.max(1, Math.min(n || 1, left ?? 999)))} max={left} label={t} /><button className="btn" onClick={e => { add(p, qty, e.currentTarget); setQty(1) }}>Agregar al carrito</button></div> : left === 0 && p.stock !== 0 ? <button className="btn" onClick={() => setCartOpen(true)}>Ya tenés todo el stock en el carrito</button> : p.stock === 0 ? <button className="btn wide" disabled>Sin stock</button> : null}
          {can && next && <div className="buy-sum"><h2>{sum.units ? `Si agregás ${qty} a tu pedido` : `Si llevás ${qty}`}</h2><p aria-live="polite">{sum.units > 0 && `Ya tenés ${plural(sum.units)}. `}{sum.units ? 'Quedarías con' : 'Serían'} <b>{plural(next.units)} a precio {tierName(next.tier).toLowerCase()}: {money(next.total)}</b> en total{next.savings > 0 ? <>, con un ahorro de <b>{money(next.savings)}</b> frente al precio minorista</> : ''}.{next.tier < (adv ? 3 : 2) && ` ${nextStep(next.units, adv)}`}</p><small>Es un cálculo anticipado: se aplica recién cuando lo agregás.</small></div>}</> : <><p className="price xl">{p.stock === 0 ? 'Sin stock' : 'Consultar precio'}</p><p className="buy-sum">{p.stock === 0 ? 'Por ahora no lo tenemos, así que no se puede sumar al carrito.' : 'Escribinos por WhatsApp y te pasamos el precio.'}</p></>}
        <WaButton className="btn ghost wide" text={`Hola, MURI. Quiero que me asesoren sobre ${t}.`}>Consultar por este perfume</WaButton>
        <ul className="ticks"><li><Icon n="seal" /><a href="#autenticidad" onClick={e => { e.preventDefault(); document.getElementById('autenticidad')?.scrollIntoView() }}>100% original y sellado: cómo comprobarlo</a></li><li><Icon n="truck" />Envíos en el día por moto y al interior por Correo Argentino</li><li><Icon n="pin" />Retiro coordinado en Zona Sur</li></ul></div></div>
    <section className="scent"><div><h2>Cómo huele</h2>{hasNotes ? <ol className="pyramid">{notes.map(([n, d, l]) => l.length > 0 && <li key={n}><h3>{n}<small>{d}</small></h3><p>{l.join(', ')}</p></li>)}</ol> : <div className="nonotes"><Star /><p>Todavía no publicamos las notas de este perfume porque preferimos verificarlas primero. Escribinos y te contamos cómo es.</p></div>}</div>
      <div><h2>Ficha</h2><dl className="facts">{facts.map(([k, v]) => <div key={k as string}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{missing.length > 0 && <p className="hint facts-note">{facts.length ? 'Falta verificar' : 'Todavía falta verificar'}: {missing.join(', ')}.</p>}{p.occasions.length > 0 && <><h3>Ideal para</h3><div className="chips">{p.occasions.map(o => <span className="chip" key={o}>{o}</span>)}</div></>}</div></section>
    <section className="auth-one" id="autenticidad"><div><Icon n="seal" /><h2>Cómo saber que tu {p.brand} es original</h2><p>Todos los perfumes que vendemos son 100% originales y te llegan sellados, con su código de barras. Además, podés comprobarlo vos.</p><Link className="link" to="/#originales">Ver las demás marcas</Link></div><Guide brand={p.brand} /></section>
    <section className="sec"><div className="head"><h2>Combinalo con</h2></div><Rail label="Productos relacionados">{rel.map(x => <Card key={x.slug} p={x} />)}</Rail></section></div>
}
