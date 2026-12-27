import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Avail, Card, Icon, Money, Photo, Qty, Rail, Star, WaButton, flask } from '../components/ui.tsx'
import { TIERS, nextStep, tierFor, unitPrice } from '../lib/pricing.ts'
import { useStore } from '../lib/store.tsx'
import type { Product, Tier } from '../lib/types.ts'
import { asset, buyable, money, title } from '../lib/util.ts'
export function useMeta(t: string, d: string) { useEffect(() => { document.title = t; document.querySelector('meta[name=description]')?.setAttribute('content', d) }, [t, d]) }
export const NotFound = () => <div className="wrap empty tall"><h1>No encontramos esa página</h1><p>Puede que el perfume ya no esté publicado.</p><Link className="btn" to="/catalogo">Ver el catálogo</Link></div>
export function ProductPage() { const { slug } = useParams(), { products } = useStore(), p = products.find(x => x.slug === slug); return p ? <View key={p.slug} p={p} /> : <NotFound /> }
function View({ p }: { p: Product }) {
  const { products, categories, sum, qtyOf, add, setCartOpen } = useStore(), [qty, setQty] = useState(1), [img, setImg] = useState(0), t = title(p), pics = p.images.length ? p.images : [flask(p)]
  useMeta(`${t} | MURI Perfumería`, p.description ?? `${t}, original. Precio mayorista desde 3 perfumes combinados. Envíos a todo el país.`)
  const after = sum.units + qty, tier = tierFor(after), now = unitPrice(p, tier), left = p.stock == null ? null : Math.max(0, p.stock - qtyOf(p.slug)), cat = categories.find(c => c.slug === p.category)
  const score = (x: Product) => +(x.brand === p.brand) * 2 + +(!!p.family && x.family === p.family) * 3 + +(!!p.gender && x.gender === p.gender) + +(x.category === p.category)
  const rel = products.filter(x => x.slug !== p.slug && buyable(x)).sort((a, b) => score(b) - score(a)).slice(0, 8), notes = [['Salida', 'Lo primero que sentís', p.notes_top], ['Corazón', 'El carácter del perfume', p.notes_heart], ['Fondo', 'Lo que queda en la piel', p.notes_base]] as const
  const facts = [['Concentración', p.concentration], ['Contenido', p.ml && `${p.ml} ml`], ['Género', p.gender], ['Familia olfativa', p.family], ['Intensidad', p.intensity], ['Duración orientativa', p.longevity]].filter(x => x[1]), hasNotes = notes.some(n => n[2].length)
  return <div className="wrap product"><nav className="crumbs" aria-label="Ubicación"><Link to="/">Inicio</Link><Link to={`/catalogo?cat=${p.category}`}>{cat?.name ?? 'Catálogo'}</Link><span>{p.name}</span></nav>
    <div className="prod-top"><div className="gallery"><div className="main-pic"><Photo p={p} src={pics[img]} eager /></div>{pics.length > 1 && <div className="thumbs">{pics.map((s, i) => <button key={s} aria-label={`Foto ${i + 1}`} aria-current={i === img} onClick={() => setImg(i)}><img src={asset(s)} alt="" /></button>)}</div>}</div>
      <div className="buy"><Link className="brand" to={`/catalogo?marca=${encodeURIComponent(p.brand)}`}>{p.brand}</Link><h1>{p.name}</h1>{p.description && <p className="lead">{p.description}</p>}<Avail p={p} />
        {now != null ? <><p className="price xl"><Money v={now} />{now < p.price_retail! && <s>{money(p.price_retail!)}</s>}<small>por unidad{tier > 1 && `, con ${after} perfumes en tu pedido`}</small></p>
          <table className="tiers"><caption>Cuenta el total de perfumes del carrito, no solo este modelo.</caption><thead><tr><th scope="col">Cantidad total</th><th scope="col">Precio c/u</th><th scope="col">Ahorrás c/u</th></tr></thead><tbody>{TIERS.map(x => { const u = unitPrice(p, x.tier as Tier)!; return <tr key={x.tier} className={x.tier === tier ? 'on' : ''}><th scope="row">{x.range}<small>{x.name}</small></th><td>{money(u)}</td><td>{u < p.price_retail! ? money(p.price_retail! - u) : '—'}</td></tr> })}</tbody></table>
          {buyable(p) && left !== 0 ? <div className="buy-row"><Qty value={qty} onChange={n => setQty(Math.max(1, Math.min(n || 1, left ?? 999)))} max={left} label={t} /><button className="btn" onClick={e => { add(p, qty, e.currentTarget); setQty(1) }}>Agregar al carrito</button></div> : left === 0 && p.stock !== 0 ? <button className="btn" onClick={() => setCartOpen(true)}>Ya tenés todo el stock en el carrito</button> : null}<p className="hint">{nextStep(sum.units)}</p></> : <p className="price xl">Consultar precio</p>}
        <WaButton className="btn ghost wide" text={`Hola, MURI. Quiero que me asesoren sobre ${t}.`}>Consultar por este perfume</WaButton>
        <ul className="ticks"><li><Icon n="seal" />Perfume original</li><li><Icon n="truck" />Envíos a todo el país</li><li><Icon n="pin" />Retiro coordinado en Zona Sur</li></ul></div></div>
    <section className="scent"><div><h2>Cómo huele</h2>{hasNotes ? <ol className="pyramid">{notes.map(([n, d, l]) => l.length > 0 && <li key={n}><h3>{n}<small>{d}</small></h3><p>{l.join(', ')}</p></li>)}</ol> : <div className="nonotes"><Star /><p>Todavía no publicamos las notas de este perfume porque preferimos verificarlas primero. Escribinos y te contamos cómo es.</p></div>}</div>
      <div><h2>Ficha</h2><dl className="facts">{facts.map(([k, v]) => <div key={k as string}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{p.occasions.length > 0 && <><h3>Ideal para</h3><div className="chips">{p.occasions.map(o => <span className="chip" key={o}>{o}</span>)}</div></>}</div></section>
    <section className="sec"><div className="head"><h2>Combinalo con</h2></div><Rail label="Productos relacionados">{rel.map(x => <Card key={x.slug} p={x} />)}</Rail></section></div>
}
