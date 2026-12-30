import { useState, type FormEvent } from 'react'
import { Icon, Thumb } from '../components/ui.tsx'
import { api, errorText } from '../lib/api.ts'
import { EMPTY, applyChanges, creation, diff, duplicateOf, newSlug, price, productError, gaps, drawn, realPhoto, rebase, risky, whole, type Change } from '../lib/products.ts'
import { MIN_SIDE } from '../lib/photos.ts'
import type { Product } from '../lib/types.ts'
import { norm, plural, priceText, slugify, title } from '../lib/util.ts'
import { Confirm, Pics, cap, useModal, type Data, type Run } from './kit.tsx'

const PRICES = [['price_retail', 'Minorista'], ['price_wholesale', 'Mayorista'], ['price_advanced', 'Desde 6'], ['offer_price', 'Oferta']] as const
type Num = typeof PRICES[number][0] | 'stock'
/** Texto tal como se escribió: un valor inválido se muestra y se explica, nunca se corrige solo. */
type Draft = Partial<Record<Num, string>> & { active?: boolean }
export type Edits = Record<string, { was: Product; d: Draft }>
const apply = (p: Product, d: Draft): Product => ({ ...p, ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'string' ? (k === 'stock' ? whole : price)(v) : v])) })
const str = priceText, stockText = (n: number | null) => n == null ? 'a confirmar' : Number.isNaN(n) ? 'no válido' : n === 0 ? 'sin stock' : 'disponible'
/** La tarifa desde 6 aparece solo si está activada en Contenido. */
const shown = (adv?: boolean) => PRICES.filter(([k]) => k !== 'price_advanced' || adv)
const F: [string, string, (p: Product) => boolean][] = [['publicado', 'Publicados', p => p.active], ['oculto', 'Sin publicar', p => !p.active], ['precio', 'Sin precio', p => p.price_retail == null], ['stock', 'Sin stock cargado', p => p.stock == null], ['agotado', 'Sin stock (0)', p => p.stock === 0], ['foto', 'Sin foto real', p => !realPhoto(p) || drawn(p)], ['notas', 'Sin notas olfativas', p => !p.notes_top.length], ['oferta', 'Con oferta', p => p.offer_price != null], ['destacado', 'Destacados', p => p.featured], ['nuevo', 'Novedades', p => p.is_new], ['vendido', 'Más vendidos', p => p.bestseller]]

export function Products({ seek = '', filter = '', data, run, busy, edits, setEdits, refresh }: { /** Búsqueda inicial, cuando se llega desde un pedido. */ seek?: string; /** Filtro inicial, cuando se llega desde Puesta a punto. */ filter?: string; data: Data; run: Run; busy: boolean; edits: Edits; setEdits: (f: Edits | ((e: Edits) => Edits)) => void; refresh: () => Promise<void> }) {
  const [q, setQ] = useState(seek), [flt, setFlt] = useState(filter), [warn, setWarn] = useState<Change[] | null>(null), [cat, setCat] = useState(''), [open, setOpen] = useState<Product | null>(null), [bad, setBad] = useState<Record<string, string>>({})
  const words = norm(q).split(/\s+/).filter(Boolean), test = F.find(f => f[0] === flt)?.[2], slugs = data.categories.map(c => c.slug)
  // Lo que se está editando no desaparece de la lista aunque deje de cumplir el filtro.
  const list = data.products.filter(p => edits[p.slug] && !q || words.every(w => norm(`${title(p)} ${p.slug}`).includes(w)) && (!cat || p.category === cat) && (!test || test(p))), dirty = Object.keys(edits).length, cols = shown(data.content.settings.advanced_on)
  const up = (p: Product, x: Draft) => { setBad(b => ({ ...b, [p.slug]: '' })); setEdits(s => { const was = s[p.slug]?.was ?? p, d = { ...s[p.slug]?.d, ...x }, n = { ...s }; if (diff(was, apply(was, d))) n[p.slug] = { was, d }; else delete n[p.slug]; return n }) }
  async function save() {
    const errs: Record<string, string> = {}, ch: Change[] = []
    for (const [slug, { was, d }] of Object.entries(edits)) { const x = apply(was, d), e = productError(x, slugs), c = diff(was, x); if (e) errs[slug] = cap(e) + '.'; else if (c) ch.push(c) }
    setBad(errs); const first = Object.keys(errs)[0]; if (first) { setQ(''); setFlt(''); setCat(''); setTimeout(() => { const r = document.getElementById('p-' + first); r?.scrollIntoView({ block: 'center' }); r?.querySelector('input')?.focus() }); return }
    if (Object.values(edits).some(({ was, d }) => risky(was, apply(was, d)))) return setWarn(ch); await send(ch)
  }
  async function send(ch: Change[]) {
    if (await run(async () => (await api()).saveProducts(ch), 'Cambios guardados.'))
      // Si se siguió escribiendo mientras guardaba, ese cambio queda pendiente sobre lo ya guardado.
      return setEdits(now => Object.fromEntries(Object.entries(now).flatMap(([k, x]) => { if (x === edits[k]) return []; const was = edits[k] ? apply(edits[k].was, edits[k].d) : x.was; return diff(was, apply(was, x.d)) ? [[k, { was, d: x.d }]] : [] })))
    // Si otro cambió algo, se conserva lo propio sobre los datos nuevos y se descarta solo el campo en disputa.
    try { const now = (await (await api()).load(true)).products; setEdits(s => Object.fromEntries(Object.entries(s).flatMap(([slug, { was, d }]) => { const p = now.find(x => x.slug === slug); if (!p) return []; const keep = rebase(was, Object.fromEntries(Object.entries(apply(was, d)).filter(([k]) => k in d)), p), n = Object.fromEntries(Object.entries(d).filter(([k]) => k in keep)); return Object.keys(n).length ? [[slug, { was: p, d: n }]] : [] }))) } catch { /* sin conexión: los cambios siguen en pantalla */ }
  }
  const counts = (f: (p: Product) => boolean) => data.products.filter(f).length
  return <><div className="adm-h"><h1>Productos</h1><button className="btn small" onClick={() => setOpen({ ...EMPTY, category: slugs[0] })}><Icon n="plus" />Nuevo perfume</button></div>
    <div className="adm-bar find"><input id="adm-q" type="search" placeholder="Buscar perfume o marca" aria-label="Buscar perfume" value={q} onChange={e => setQ(e.target.value)} /><select id="adm-f" aria-label="Filtrar" value={flt} onChange={e => setFlt(e.target.value)}><option value="">Todos ({data.products.length})</option>{F.map(([k, l, f]) => <option key={k} value={k}>{l} ({counts(f)})</option>)}</select><select aria-label="Categoría" value={cat} onChange={e => setCat(e.target.value)}><option value="">Todas las categorías</option>{data.categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
    <p className="hint adm-note">{plural(list.length)}. Stock vacío quiere decir "a confirmar"; 0, que no hay.</p>
    <ul className="pl">{list.map(p => { const ed = edits[p.slug], e = apply(ed?.was ?? p, ed?.d ?? {}), val = (k: Num) => ed?.d[k] ?? str((ed?.was ?? p)[k]), t = title(p); return <li key={p.slug} id={'p-' + p.slug} className={(ed ? 'dirty ' : '') + (e.active ? '' : 'off')}>
      <div className="pl-h"><Thumb p={p} /><div><b>{t}</b><span>{[p.concentration, p.ml && p.ml + ' ml'].filter(Boolean).join(', ')}</span><div className="tags">{!e.active && <span className="badge">Sin publicar</span>}{p.bestseller && <span className="badge">Más vendido</span>}{p.is_new && <span className="badge">Novedad</span>}{p.featured && <span className="badge">Destacado</span>}</div></div></div>
      <div className="pl-n">{cols.filter(([k]) => k !== 'offer_price' || p.offer_price != null).map(([k, l]) => <label key={k}>{l}<input inputMode="decimal" aria-label={`${l} de ${t}`} aria-invalid={Number.isNaN(e[k])} value={val(k)} placeholder="Sin precio" disabled={busy} onChange={ev => up(p, { [k]: ev.target.value })} /></label>)}
        <label className="st">Stock <small className={e.stock === 0 ? 'zero' : ''}>{stockText(e.stock)}</small><input inputMode="numeric" aria-label={`Stock de ${t}`} aria-invalid={Number.isNaN(e.stock)} value={val('stock')} placeholder="Sin dato" disabled={busy} onChange={ev => up(p, { stock: ev.target.value })} /></label></div>
      <div className="pl-a"><label className="ck"><input type="checkbox" aria-label={`${t} publicado`} checked={e.active} disabled={busy} onChange={ev => up(p, { active: ev.target.checked })} />Publicado</label><button className="link" aria-label={`Editar ficha de ${t}`} onClick={() => setOpen(p)} disabled={!!ed} title={ed ? 'Primero guardá o descartá los cambios de este perfume' : undefined}>Editar ficha</button></div>
      {bad[p.slug] && <p className="error" role="alert">{bad[p.slug]}</p>}</li> })}</ul>
    {!list.length && <div className="empty"><h2>Ningún perfume coincide</h2><button className="btn ghost" onClick={() => { setQ(''); setFlt(''); setCat('') }}>Limpiar filtros</button></div>}
    {dirty > 0 && <div className="save-bar"><button className="btn" onClick={save} disabled={busy}>{busy ? 'Guardando…' : `Guardar ${dirty} ${dirty === 1 ? 'cambio' : 'cambios'}`}</button><button className="btn ghost" disabled={busy} onClick={() => { setEdits({}); setBad({}) }}>Descartar</button></div>}
    {warn && <Confirm title="¿Publicar aunque falten datos?" yes="Publicar igual" close={() => setWarn(null)} onYes={() => send(warn)}><ul className="issues">{Object.values(edits).filter(({ was, d }) => risky(was, apply(was, d))).map(({ was, d }) => <li key={was.slug}>{title(was)}: {gaps(apply(was, d)).join(' y ')}</li>)}</ul>{RISK}</Confirm>}
    {open && <Editor key={open.slug} p={open} data={data} run={run} refresh={refresh} close={() => setOpen(null)} />}</>
}

const RISK = <p>Sin precio dice "Consultar precio" y no se puede comprar. Sin stock se puede pedir, pero no confirmar la venta.</p>
function Editor({ p, data, run, refresh, close }: { p: Product; data: Data; run: Run; refresh: () => Promise<void>; close: () => void }) {
  const isNew = !p.slug, [base, setBase] = useState(p), [d, setD] = useState(p), [n, setN] = useState<Record<string, string>>(() => Object.fromEntries([...PRICES.map(x => x[0]), 'stock', 'ml'].map(k => [k, str(p[k as Num])]))), [know, setKnow] = useState(p.stock == null ? 'nose' : p.stock === 0 ? 'cero' : 'hay')
  const [lists, setLists] = useState(() => Object.fromEntries((['notes_top', 'notes_heart', 'notes_base', 'occasions'] as const).map(k => [k, p[k].join(', ')]))), [e, setE] = useState(''), [busy, setBusy] = useState(false), [ask, setAsk] = useState<'' | 'salir' | 'borrar' | 'publicar'>('')
  const up = (x: Partial<Product>) => { setE(''); setD(s => ({ ...s, ...x })) }, num = (k: string, v: string) => { setE(''); setN(s => ({ ...s, [k]: v })) }, split = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)
  const text = (s: string | null) => s?.trim() || null
  const full = (): Product => ({ ...d, brand: d.brand.trim().replace(/\s+/g, ' '), name: d.name.trim().replace(/\s+/g, ' '), family: text(d.family), concentration: text(d.concentration), intensity: text(d.intensity), longevity: text(d.longevity), description: text(d.description), ...Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, split(v)])), ...Object.fromEntries(PRICES.map(([k]) => [k, price(n[k])])), ml: whole(n.ml), stock: know === 'nose' ? null : know === 'cero' ? 0 : n.stock.trim() ? whole(n.stock) : NaN, offer_ok: !!n.offer_price.trim() && !!d.offer_ok, photo_real: d.images.length > 0 && !!d.photo_real, photo_alt: d.images.length ? text(d.photo_alt ?? null) : null })
  const dirty = !!diff(base, full()), leave = () => dirty ? setAsk('salir') : close(), dlg = useModal(leave)
  const txt = (k: 'brand' | 'name' | 'family' | 'concentration' | 'intensity' | 'longevity', l: string, max: number, req?: boolean) => <label>{l}<input value={d[k] ?? ''} required={req} maxLength={max} onChange={ev => up({ [k]: ev.target.value })} /></label>
  const arr = (k: string, l: string) => <label>{l}<input value={lists[k]} maxLength={400} placeholder="Separadas por coma" onChange={ev => { setE(''); setLists(s => ({ ...s, [k]: ev.target.value })) }} /></label>
  async function save(ev?: FormEvent, sure = false) {
    ev?.preventDefault(); if (busy) return; const x = full(), cats = data.categories.map(c => c.slug); let er = productError(x, cats)
    const dup = duplicateOf(x, data.products); if (!er && dup) er = `ya existe ${title(dup)}. Editá ese perfume, o cargá el contenido o la concentración que lo distinguen`
    if (!er && isNew) { x.slug = newSlug(x, data.products); x.import_key = slugify([title(x), x.concentration, x.ml && x.ml + 'ml'].filter(Boolean).join(' ')).slice(0, 160); if (x.slug.length < 2) er = 'no se pudo crear el identificador: ya hay uno igual' }
    if (er) return setE(cap(er) + '.')
    const c = isNew ? creation(x) : diff(base, x); if (!c) return close()
    try { applyChanges(data.products.map(y => y.slug === base.slug ? base : y), [c], cats, () => false) } catch (z) { return setE(errorText(z)) }
    if (!sure && risky(isNew ? null : base, x)) return setAsk('publicar')
    setBusy(true)
    try { await (await api()).saveProducts([c]) } catch (z) {
      setE(errorText(z)); if (/CAMBIO_MIENTRAS/.test((z as Error).message)) try {
        const now = (await (await api()).load(true)).products.find(y => y.slug === base.slug); if (now) { const m: Product = { ...now, ...rebase(base, c.set, now) }; setBase(now); setD(m); setN(Object.fromEntries(Object.keys(n).map(k => [k, str(m[k as Num])]))); setKnow(m.stock == null ? 'nose' : m.stock === 0 ? 'cero' : 'hay'); setLists(Object.fromEntries(Object.keys(lists).map(k => [k, m[k as 'occasions'].join(', ')]))); setE(errorText(z) + ' Ya ves los datos nuevos con el resto de tus cambios: revisalos y guardá de nuevo.'); refresh().catch(() => { }) }
      } catch { /* sin conexión */ }
      return
    } finally { setBusy(false) }
    close(); run(async () => { }, isNew ? x.active ? 'Perfume guardado y publicado.' : 'Perfume guardado, sin publicar.' : 'Perfume guardado.')
  }
  const sel = (k: 'active' | 'bestseller' | 'is_new' | 'featured' | 'offer_ok' | 'photo_real' | 'photo_ai', l: string) => <label className="ck" key={k}><input type="checkbox" checked={!!d[k]} onChange={ev => up({ [k]: ev.target.checked })} />{l}</label>
  return <><dialog className="sheet adm-sheet" {...dlg} onClick={undefined} aria-labelledby="ed-t"><form onSubmit={save}><div className="drawer-head"><h2 id="ed-t">{isNew ? 'Nuevo perfume' : title(p)}</h2><button type="button" className="ico" onClick={leave} aria-label="Cerrar"><Icon n="close" /></button></div>
    <p className="hint">{isNew ? 'Se guarda sin publicar hasta que lo marques abajo.' : <>Identificador: <code>{p.slug}</code>. No cambia aunque edites el nombre, así los enlaces y los pedidos siguen funcionando.</>}</p>
    <h3>Datos</h3><div className="form">{txt('brand', 'Marca', 80, true)}{txt('name', 'Nombre', 160, true)}<label>Categoría<select value={d.category} onChange={ev => up({ category: ev.target.value })}>{data.categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label><label>Género<select value={d.gender ?? ''} onChange={ev => up({ gender: ev.target.value || null })}><option value="">Sin definir</option><option value="femenino">Femenino</option><option value="masculino">Masculino</option><option value="unisex">Unisex</option></select></label>{txt('concentration', 'Concentración', 40)}<label>Contenido en ml<input inputMode="numeric" value={n.ml} onChange={ev => num('ml', ev.target.value)} /></label><label className="full">Descripción<textarea maxLength={4000} value={d.description ?? ''} onChange={ev => up({ description: ev.target.value })} /></label></div>
    <h3>Precios en pesos</h3><p className="hint">Con coma para los centavos: 49.087,50.</p><div className="form">{shown(data.content.settings.advanced_on).map(([k, l]) => <label key={k}>{k === 'offer_price' ? 'Oferta (opcional)' : { price_retail: 'Minorista (1 o 2)', price_wholesale: 'Mayorista (desde 3)', price_advanced: 'Mayorista avanzado (desde 6)' }[k]}<input inputMode="decimal" value={n[k]} placeholder={k === 'offer_price' ? 'Sin oferta' : 'Sin precio'} aria-invalid={Number.isNaN(price(n[k]))} onChange={ev => num(k, ev.target.value)} /></label>)}{n.offer_price.trim() && sel('offer_ok', 'La oferta es real y está vigente')}</div>
    <h3>Stock</h3><div className="seg" role="radiogroup" aria-label="Stock">{[['nose', 'A confirmar'], ['cero', 'Sin stock'], ['hay', 'Cargar unidades']].map(([k, l]) => <label key={k}><input type="radio" name="stock" checked={know === k} onChange={() => { setE(''); setKnow(k) }} />{l}</label>)}</div>{know === 'hay' ? <label className="units">Unidades disponibles<input inputMode="numeric" value={n.stock} onChange={ev => num('stock', ev.target.value)} /></label> : <p className="hint">{know === 'nose' ? 'Se puede pedir, y en la tienda figura "Disponibilidad a confirmar".' : 'Se ve en la tienda, pero no se puede agregar al carrito.'}</p>}
    <h3>Fotos</h3><Pics list={d.images} onChange={images => up({ images, photo_real: images.length > 0 && d.photo_real, photo_ai: images.length > 0 && d.photo_ai })} label="Subir foto del perfume" min={MIN_SIDE} />{d.images.length ? <>{sel('photo_real', 'Son de este perfume y tengo permiso para usarlas')}{sel('photo_ai', 'Están hechas o retocadas con IA: avisar que son ilustrativas')}<div className="form"><label className="full">Descripción de la foto (opcional)<input maxLength={160} placeholder={title(d).trim() || 'Marca y nombre'} value={d.photo_alt ?? ''} onChange={ev => up({ photo_alt: ev.target.value })} /></label></div></> : <p className="hint">Sin fotos, la tienda dice "Foto pendiente".</p>}{d.images.length > 0 && !d.photo_real && <p className="hint">Sin esa confirmación, la tienda no las muestra y sigue diciendo "Foto pendiente".</p>}
    <h3>Cómo huele</h3><p className="hint">Solo datos verificados. Lo que dejes vacío no se inventa.</p><div className="form">{txt('family', 'Familia olfativa', 80)}{arr('notes_top', 'Notas de salida')}{arr('notes_heart', 'Notas de corazón')}{arr('notes_base', 'Notas de fondo')}{txt('intensity', 'Intensidad', 60)}{txt('longevity', 'Duración orientativa', 80)}{arr('occasions', 'Ocasiones de uso')}</div>
    <h3>Publicación</h3><div className="form">{sel('active', 'Publicado en la tienda')}{sel('bestseller', 'Más vendido')}{sel('is_new', 'Novedad')}{sel('featured', 'Destacado')}{<p className="hint full">Con 3 o más destacados, la portada muestra "Fragancias destacadas". No dice que sean los más vendidos.</p>}</div>
    <div className="stick">{e && <p className="error" role="alert" style={{ width: '100%' }}>{e}</p>}<button className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>{!isNew && <button type="button" className="btn ghost" disabled={busy} onClick={() => setAsk('borrar')}>Eliminar</button>}</div></form></dialog>
    {ask === 'publicar' && <Confirm title="¿Publicar aunque falten datos?" yes="Publicar igual" close={() => setAsk('')} onYes={() => save(undefined, true)}><p><b>{title(d)}: {gaps(full()).join(' y ')}.</b></p>{RISK}</Confirm>}
    {ask === 'salir' && <Confirm title="¿Salir sin guardar?" yes="Salir" close={() => setAsk('')} onYes={close}><p>Se pierden los cambios de esta ficha.</p></Confirm>}
    {ask === 'borrar' && <Confirm title={`¿Eliminar ${title(p)}?`} yes="Eliminar" close={() => setAsk('')} onYes={async () => { setBusy(true); try { await (await api()).saveProducts([{ slug: p.slug, remove: true, was: {}, set: {} }]); close(); run(async () => { }, 'Perfume eliminado.') } catch (z) { setE(errorText(z)); setBusy(false) } }}><p>Sirve para una carga por error. Si dejaste de venderlo, despublicalo: conserva sus datos y su historial.</p></Confirm>}</>
}
