import { useState } from 'react'
import { Icon, Thumb } from '../components/ui.tsx'
import { api } from '../lib/api.ts'
import { contentError } from '../lib/content.ts'
import { diff } from '../lib/products.ts'
import type { Content, Product } from '../lib/types.ts'
import { newest, title } from '../lib/util.ts'
import { Pics, type Drafts, type Run } from './kit.tsx'

// ───────── Contenido: los formularios se arman desde este esquema ─────────
type Field = { k: string; l: string; t?: 'area' | 'img' | 'check' | 'lines' | 'list'; of?: Field[]; max?: number }
const btn: Field[] = [{ k: 'label', l: 'Texto del botón' }, { k: 'to', l: 'Enlace interno (ej. /catalogo)' }]
const SHOT: Field[] = [{ k: 'image', l: 'Imagen o portada del video', t: 'img' }, { k: 'label', l: 'Título corto' }, { k: 'url', l: 'Enlace al video o publicación (opcional)' }]
const SCHEMA: { key: keyof Content; name: string; hint?: string; fields: Field[] }[] = [
  { key: 'settings', name: 'Contacto, envíos y retiro', fields: [{ k: 'whatsapp', l: 'WhatsApp con código de país (54 9, área y número)' }, { k: 'instagram_url', l: 'Enlace de Instagram' }, { k: 'mercadolibre_url', l: 'Enlace de Mercado Libre' }, { k: 'ml_sales', l: 'Ventas en Mercado Libre' }, { k: 'ml_reputation', l: 'Reputación en Mercado Libre' }, { k: 'ml_confirmed', l: 'Revisé ventas y reputación en mi perfil', t: 'check' }, { k: 'map_query', l: 'Zona del mapa (sin dirección exacta)' }, { k: 'bar', l: 'Barra superior, un mensaje por línea', t: 'lines' }, { k: 'carrier', l: 'Transportista nacional (se muestra solo si marcás lo siguiente)' }, { k: 'carrier_ok', l: 'El transportista me confirmó que acepta perfumes con alcohol', t: 'check' }, { k: 'shipping_text', l: 'Envío nacional a cotizar', t: 'area' }, { k: 'sameday_text', l: 'Motomensajería', t: 'area' }, { k: 'pickup_text', l: 'Retiro presencial', t: 'area' }, { k: 'advanced_on', l: 'Activar un tercer precio desde 6 unidades (hoy apagado: desde 3 rige el mayorista)', t: 'check' }] },
  { key: 'banners', name: 'Banners', fields: [{ k: 'title', l: 'Título' }, { k: 'text', l: 'Descripción', t: 'area' }, { k: 'image', l: 'Imagen (2400 × 1000)', t: 'img' }, { k: 'image_mobile', l: 'Imagen para celular (1200 × 700)', t: 'img' }, { k: 'dark', l: 'Imagen oscura, texto claro', t: 'check' }, { k: 'buttons', l: 'Botones', t: 'list', of: btn, max: 2 }] },
  { key: 'home', name: 'Textos y fotos de la página principal', fields: [{ k: 'wholesale_title', l: 'Mayorista: título' }, { k: 'wholesale_text', l: 'Mayorista: texto', t: 'area' }, { k: 'advice_title', l: 'Asesoramiento: título' }, { k: 'advice_text', l: 'Asesoramiento: texto', t: 'area' }, { k: 'about_title', l: 'Quiénes somos: título' }, { k: 'about_text', l: 'Quiénes somos: texto', t: 'area' }, { k: 'about_points', l: 'Quiénes somos: compromisos, uno por línea', t: 'lines' }, { k: 'founder_photo', l: 'Foto real de Thiago', t: 'img' }, { k: 'business_photo', l: 'Foto real del depósito', t: 'img' }, { k: 'media', l: 'Negocio, videos y despachos', t: 'list', of: SHOT, max: 5 }, { k: 'instagram_title', l: 'Instagram: título' }, { k: 'instagram_text', l: 'Instagram: texto', t: 'area' }, { k: 'instagram_images', l: 'Instagram: destacadas y contenido educativo', t: 'list', of: SHOT, max: 6 }] },
  { key: 'testimonials', name: 'Testimonios', hint: 'Solo opiniones reales y con permiso. Usá el nombre de pila y tapá teléfonos, direcciones y números de pedido en las capturas.', fields: [{ k: 'name', l: 'Nombre de pila' }, { k: 'source', l: 'Origen (Instagram, Mercado Libre…)' }, { k: 'text', l: 'Testimonio', t: 'area' }, { k: 'image', l: 'Captura o foto', t: 'img' }, { k: 'ok', l: 'Tengo permiso para publicarlo', t: 'check' }] },
  { key: 'stats', name: 'Estadísticas comerciales', hint: 'Cargá solo datos que puedas demostrar.', fields: [{ k: 'value', l: 'Dato (ej. +2 años)' }, { k: 'label', l: 'Qué mide' }] },
  { key: 'faqs', name: 'Preguntas frecuentes', fields: [{ k: 'q', l: 'Pregunta' }, { k: 'a', l: 'Respuesta', t: 'area' }] }]
type Obj = Record<string, unknown>
const blank = (f: Field[]): Obj => Object.fromEntries(f.map(x => [x.k, x.t === 'list' || x.t === 'lines' ? [] : x.t === 'check' ? false : '']))
function Fields({ f, v, on }: { f: Field[]; v: Obj; on: (v: Obj) => void }) {
  return <div className="form">{f.map(x => { const val = v[x.k], set = (y: unknown) => on({ ...v, [x.k]: y })
    if (x.t === 'img') return <div className="fld" key={x.k}>{x.l}<Pics max={1} list={val ? [val as string] : []} onChange={l => set(l[0] ?? '')} /></div>
    if (x.t === 'check') return <label className="ck" key={x.k}><input type="checkbox" checked={!!val} onChange={e => set(e.target.checked)} />{x.l}</label>
    if (x.t === 'list') return <div className="fld full" key={x.k}>{x.l}<ListEd f={x.of!} v={(val ?? []) as Obj[]} on={set} max={x.max} /></div>
    return <label key={x.k} className={x.t ? 'full' : ''}>{x.l}{x.t ? <textarea value={x.t === 'lines' ? ((val ?? []) as string[]).join('\n') : (val ?? '') as string} onChange={e => set(x.t === 'lines' ? e.target.value.split('\n') : e.target.value)} /> : <input value={(val ?? '') as string} onChange={e => set(e.target.value)} />}</label> })}</div>
}
function ListEd({ f, v, on, max = 40 }: { f: Field[]; v: Obj[]; on: (v: Obj[]) => void; max?: number }) {
  return <div>{v.map((x, i) => <div className="item" key={i}><div className="item-h"><b>{i + 1}</b><span className="row">{i > 0 && <button type="button" className="link" onClick={() => { const n = [...v];[n[i - 1], n[i]] = [n[i], n[i - 1]]; on(n) }}>Subir</button>}<button type="button" className="ico" aria-label="Eliminar" onClick={() => on(v.filter((_, j) => j !== i))}><Icon n="trash" /></button></span></div><Fields f={f} v={x} on={y => on(v.map((z, j) => j === i ? y : z))} /></div>)}{v.length < max && <button type="button" className="btn ghost small" onClick={() => on([...v, blank(f)])}><Icon n="plus" />Agregar</button>}</div>
}
/** Elegir y ordenar los recién llegados. La marca "Novedad" vive en cada perfume; el orden, en el contenido de la página principal. */
function NewOrder({ c, products, run }: { c: Content; products: Product[]; run: Run }) {
  const [l, setL] = useState(() => newest(products, c.home.new_order).map(p => p.slug)), by = new Map(products.map(p => [p.slug, p]))
  const move = (i: number, d: number) => setL(v => { const n = [...v];[n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const save = () => run(async () => { const a = await api(), ch = products.flatMap(p => diff(p, { ...p, is_new: l.includes(p.slug) }) ?? []); if (ch.length) await a.saveProducts(ch); await a.saveContent('home', { ...c.home, new_order: l.filter(s => by.get(s)?.active) }) }, 'Recién llegados guardados.')
  return <div className="box"><p className="hint" style={{ textAlign: 'left', margin: '0 0 14px' }}>El primero sale grande y los cinco siguientes en la lista. El resto se ve en "Ver novedades". Si no hay ninguno visible, la sección no aparece.</p>
    <ol className="new-order">{l.map((s, i) => { const p = by.get(s)!; return <li key={s}><b>{i + 1}</b><Thumb p={p} /><span>{title(p)}{!p.active && <small> (oculto)</small>}</span><button className="link" disabled={!i} aria-label={`Subir ${title(p)}`} onClick={() => move(i, -1)}>Subir</button><button className="link" disabled={i === l.length - 1} aria-label={`Bajar ${title(p)}`} onClick={() => move(i, 1)}>Bajar</button><button className="ico" aria-label={`Quitar ${title(p)}`} onClick={() => setL(l.filter(x => x !== s))}><Icon n="trash" /></button></li> })}</ol>
    <div className="adm-bar"><select aria-label="Sumar un perfume" value="" onChange={e => e.target.value && setL([...l, e.target.value])}><option value="">Sumar un perfume…</option>{products.filter(p => !l.includes(p.slug)).sort((a, b) => title(a).localeCompare(title(b))).map(p => <option key={p.slug} value={p.slug}>{title(p)}</option>)}</select></div><button className="btn" onClick={save}>Guardar recién llegados</button></div>
}
export function ContentTab({ c, products, run, drafts }: { c: Content; products: Product[]; run: Run; drafts: Drafts }) {
  const [k, setK] = useState<keyof Content | 'nuevos'>('settings'), s = SCHEMA.find(x => x.key === k)
  return <><h1>Contenido</h1><div className="adm-bar chips">{SCHEMA.map(x => <button key={x.key} className={'chip ' + (x.key === k ? 'on' : '')} onClick={() => setK(x.key)}>{x.name}</button>)}<button className={'chip ' + (k === 'nuevos' ? 'on' : '')} onClick={() => setK('nuevos')}>Recién llegados</button></div>{s ? <ContentForm key={k} s={s} init={c[s.key]} run={run} drafts={drafts} /> : <NewOrder c={c} products={products} run={run} />}</>
}
function ContentForm({ s, init, run, drafts }: { s: typeof SCHEMA[number]; init: unknown; run: Run; drafts: Drafts }) {
  const [v, set] = useState(drafts.get(s.key) ?? init), setV = (x: unknown) => { drafts.set(s.key, x); set(x) }, dirty = drafts.has(s.key)
  return <div className="box">{s.hint && <p className="hint" style={{ textAlign: 'left', margin: '0 0 14px' }}>{s.hint}</p>}{Array.isArray(v) ? <ListEd f={s.fields} v={v as Obj[]} on={setV} /> : <Fields f={s.fields} v={v as Obj} on={setV} />}<button className="btn" style={{ marginTop: 18 }} onClick={() => run(async () => { const e = contentError(s.key, v as never); if (e) throw new Error(e); await (await api()).saveContent(s.key, v as never); drafts.delete(s.key) }, 'Contenido guardado.')}>Guardar {s.name.toLowerCase()}</button>{dirty && <p className="hint" style={{ marginTop: 10 }}>Hay cambios sin guardar. <button className="link" onClick={() => { drafts.delete(s.key); set(init) }}>Descartar</button></p>}</div>
}
