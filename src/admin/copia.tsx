import { useEffect, useMemo, useState } from 'react'
import { IS_DEMO, api, errorText } from '../lib/api.ts'
import { LABEL } from '../lib/importer.ts'
import { canKeep, lastCopy, noteCopy, room, savedAt, when, type Copy } from '../lib/local.ts'
import { SECTIONS, compare, current, mark, open, pack, restore, type Current, type Done, type Opened, type Section } from '../lib/paquete.ts'
import { undoable } from '../lib/products.ts'
import { money, plural, title } from '../lib/util.ts'
import { Confirm, saveFile, type Data, type Run } from './kit.tsx'
export interface CopyState { last: Copy | null; saved: string | null; /** Hay cambios que no están en ninguna copia. */ stale: boolean; /** Cambios escritos en Productos que todavía no se guardaron. */ open: boolean; busy: boolean; error: string; make: () => Promise<boolean>; /** Lo cargado es exactamente lo de una copia que se abrió: también cuenta como copiado. */ adopt: (o: Opened, d: Data) => Promise<void> }
const pics = (n: number) => n === 1 ? '1 foto' : `${n} fotos`

/** Una sola copia para todo el panel: el aviso, la puesta a punto y esta pestaña muestran lo mismo. */
export function useCopy(data: Data | null, open: boolean): CopyState {
  const [now, setNow] = useState(''), [last, setLast] = useState(lastCopy), [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => { let on = true; if (data) mark(data).then(m => { if (on) setNow(m) }, () => { }); return () => { on = false } }, [data])
  const saved = IS_DEMO ? savedAt() : null
  const make = async () => {
    if (busy) return false; setBusy(true); setError('')
    try {
      const d = await (await api()).load(true), at = new Date(), r = await pack(d, at), z = (n: number) => String(n).padStart(2, '0')
      await saveFile(`muri-copia-${at.toLocaleDateString('sv-SE')}-${z(at.getHours())}${z(at.getMinutes())}.zip`, r.blob)
      const c = { at: at.toISOString(), mark: await mark(d), products: r.products, photos: r.photos }; noteCopy(c); setLast(c); return true
    } catch (e) { setError(errorText(e)); return false } finally { setBusy(false) }
  }
  const adopt = async (o: Opened, d: Data) => {
    const r = compare(o, await current(d), true, true); if (r.items.length || r.sections.length || r.kept || r.cats.length || r.same !== d.products.length || o.lost.length || o.categorias.length !== d.categories.length || Object.keys(o.contenido).length < Object.keys(SECTIONS).length) return
    const c = { at: o.fecha, mark: await mark(d), products: r.same, photos: o.photos.size }; if (!Number.isNaN(Date.parse(o.fecha))) { noteCopy(c); setLast(c) }
  }
  return { last, saved, adopt, open, busy, error, make, stale: !!now && last?.mark !== now && (!!saved || !!last || !IS_DEMO) }
}

/** Dónde está lo cargado y si ya hay una copia de eso. */
export function CopyBox({ copy, more }: { copy: CopyState; more?: () => void }) {
  const full = IS_DEMO ? room() : 0
  return <div className={'box keep' + (copy.stale ? ' warn' : '')}><h2>Tu copia</h2>
    {!canKeep() && IS_DEMO && <p className="error" role="alert"><b>Este navegador no está guardando.</b> Lo que cargues se pierde al recargar. Usá una ventana normal, no privada, o guardá una copia antes de salir.</p>}
    <dl><div><dt>{IS_DEMO ? 'Guardado en este navegador' : 'Guardado'}</dt><dd>{IS_DEMO ? copy.saved ? when(copy.saved) : 'todavía no cambiaste nada' : 'en la base'}</dd></div><div><dt>Última copia</dt><dd>{copy.last ? `${when(copy.last.at)}, ${plural(copy.last.products)} y ${pics(copy.last.photos)}` : 'ninguna desde este navegador'}</dd></div></dl>
    <p>{copy.stale ? <b>Hay cambios que no están en ninguna copia.</b> : copy.last ? 'La copia está al día.' : 'Cuando cargues datos, guardá una copia en tu computadora.'}{IS_DEMO && ' Si se borran los datos del navegador, la copia es lo único que queda.'}</p>
    {copy.open && <p className="hint">En Productos hay cambios escritos sin guardar: no entran en la copia hasta que los guardes.</p>}
    {full > .7 && <p className="hint">Este navegador tiene ocupado el {Math.round(full * 100)} % del lugar. Si se llena, no se pierde nada: las fotos que falten quedan en su carpeta y se cargan juntas en la tienda real.</p>}
    {copy.error && <p className="error" role="alert">{copy.error}</p>}
    <div className="row"><button className="btn small" disabled={copy.busy} onClick={copy.make}>{copy.busy ? 'Preparando…' : 'Guardar una copia'}</button>{more && <button className="btn ghost small" onClick={more}>Abrir una copia</button>}</div></div>
}

const NAMES: Record<string, string> = { ...LABEL, brand: 'Marca', name: 'Nombre', description: 'Descripción', notes_top: 'Notas de salida', notes_heart: 'Notas de corazón', notes_base: 'Notas de fondo', intensity: 'Intensidad', longevity: 'Duración', occasions: 'Ocasiones', active: 'Publicado', featured: 'Destacado', is_new: 'Novedad', bestseller: 'Más vendido', images: 'Fotos', photo_real: 'Fotos confirmadas', photo_ai: 'Imagen ilustrativa', photo_alt: 'Descripción de la foto' }
const show = (k: string, v: unknown) => v == null || v === '' || Array.isArray(v) && !v.length ? 'sin dato' : k === 'images' ? pics((v as string[]).length) : Array.isArray(v) ? v.join(', ') : /price/.test(k) ? money(v as number) : v === true ? 'sí' : v === false ? 'no' : String(v).length > 60 ? String(v).slice(0, 60) + '…' : String(v)

export function CopyTab({ data, run, busy, copy }: { data: Data; run: Run; busy: boolean; copy: CopyState }) {
  const [o, setO] = useState<Opened | null>(null), [cur, setCur] = useState<Current | null>(null), [name, setName] = useState(''), [e, setE] = useState(''), [step, setStep] = useState(''), [replace, setReplace] = useState(false), [stock, setStock] = useState(false), [off, setOff] = useState<string[]>([]), [secs, setSecs] = useState<Partial<Record<Section, boolean>>>({}), [ask, setAsk] = useState(false), [undo, setUndo] = useState<Done | null>(null), [skipped, setSkipped] = useState<string[]>([]), [revert, setRevert] = useState(false)
  const reset = () => { setO(null); setName(''); setE(''); setReplace(false); setStock(false); setOff([]); setSecs({}) }
  useEffect(() => { let on = true; if (o) current(data).then(c => { if (on) setCur(c) }, x => { if (on) setE(errorText(x)) }); return () => { on = false } }, [o, data])
  async function read(f?: File) {
    if (!f) return; reset(); setUndo(null); setSkipped([]); setStep('Revisando la copia…')
    try { if (f.size > 200e6) throw new Error('El archivo supera los 200 MB.'); const x = await open(new Uint8Array(await f.arrayBuffer())); setO(x); setName(f.name); if (copy.stale) await copy.adopt(x, data) } catch (x) { setE(errorText(x)) } finally { setStep('') }
  }
  const r = useMemo(() => o && cur ? compare(o, cur, replace, stock) : null, [o, cur, replace, stock]), other = useMemo(() => o && cur && !replace ? compare(o, cur, true, stock).items.length : 0, [o, cur, replace, stock])
  const good = r?.items.filter(i => !i.bad) ?? [], chosen = good.filter(i => !off.includes(i.p.slug)), on = (s: { k: Section; fresh: boolean }) => secs[s.k] ?? (s.fresh || replace), sections = r?.sections.filter(on).map(s => s.k) ?? [], total = chosen.length + sections.length
  const over = chosen.reduce((n, i) => n + i.fields.filter(f => !f.fill).length, 0), hidden = chosen.filter(i => i.hidden)
  const go = async () => { let d: Done | null = null; try { if (await run(async () => { d = await restore(await api(), o!, cur!, r!, chosen, sections, setStep) }, 'Copia recuperada.')) { await copy.adopt(o!, await (await api()).load(true)).catch(() => { }); reset(); setUndo(d) } } finally { setStep('') } }
  const back = async () => {
    const left: string[] = []; if (await run(async () => {
      const a = await api(), now = await a.load(true), u = undoable(undo!.changes, now.products); left.push(...u.skipped); if (u.changes.length) await a.saveProducts(u.changes)
      for (const c of undo!.content) { if (JSON.stringify(now.content[c.k]) !== JSON.stringify(c.now)) left.push(`${SECTIONS[c.k]}: cambió después`); else await a.saveContent(c.k, c.was as typeof now.content[Section]) }
    }, 'Listo. Volvió lo que no había cambiado después.')) { setUndo(null); setSkipped(left) }
  }
  return <><h1>Copia</h1>
    {undo && <div className="box undo" role="status"><span><b>Copia recuperada: {plural(undo.changes.length)}{undo.content.length > 0 && ` y ${undo.content.length === 1 ? '1 sección' : `${undo.content.length} secciones`}`}.</b> Si algo no quedó como esperabas, podés volver atrás.</span><button className="btn ghost small" disabled={busy} onClick={() => setRevert(true)}>Deshacer</button></div>}
    {skipped.length > 0 && <div className="box" role="status"><b>Esto no se tocó porque cambió después:</b><ul className="issues">{skipped.map(x => <li key={x}>{x}</li>)}</ul></div>}
    <CopyBox copy={copy} />
    <details className="box"><summary>Qué lleva la copia</summary><p><b>Sí:</b> perfumes, precios de venta, stock, categorías, notas, descripciones, destacados, fotos, banners, textos, preguntas y datos de envío y retiro.</p><p><b>No:</b> pedidos, clientes, testimonios, costos, claves ni el número de WhatsApp. Eso se carga aparte en la tienda real.</p><p>Es un solo .zip. Guardalo sin rearmarlo y no lo subas a GitHub. Las fotos van achicadas para la web: conservá las originales.</p></details>
    <div className="box"><h2>Abrir una copia</h2><p>Sirve para pasar a otro navegador, a la tienda real, o para comprobar que la copia está entera. Primero ves los cambios; nada se guarda hasta que confirmes.</p>
      <label className="btn ghost small">Elegir copia<input id="rec" type="file" accept=".zip,.json" className="vh" disabled={busy || !!step} onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ''; read(f) }} /></label>{step && <span className="hint reading" role="status">{step}</span>}</div>
    {e && <p className="error" role="alert">{e}</p>}
    {o && r && <div className="rec"><h2>{name}</h2><p><b>{o.lost.length ? 'La copia se puede leer, pero le faltan fotos.' : 'La copia está entera.'}</b> Tiene {plural(o.productos.length)} y {pics(o.photos.size)}{o.fecha && !Number.isNaN(Date.parse(o.fecha)) && `, y es de ${when(o.fecha).replace(/^el /, 'fecha ')}`}.</p>
      {o.lost.length > 0 && <div className="box"><b>Fotos dañadas, no se recuperan:</b><ul className="issues">{o.lost.map(x => <li key={x}>{x}</li>)}</ul></div>}
      <div className="seg two" role="radiogroup" aria-label="Qué hacer con lo que ya está cargado">{[[false, 'Solo completar lo vacío'], [true, 'Completar y reemplazar']].map(([v, l]) => <label key={String(l)}><input type="radio" name="modo-copia" checked={replace === v} onChange={() => { setReplace(v as boolean); setOff([]); setSecs({}) }} />{l}</label>)}</div>
      {replace && <label className="ck"><input type="checkbox" checked={stock} onChange={ev => setStock(ev.target.checked)} />Reemplazar también el stock que ya está cargado (pisa lo vendido desde la copia)</label>}
      {!r.items.length && !r.sections.length ? <p role="status">{other ? `No hay nada vacío para completar. Hay ${plural(other)} con datos distintos: para traerlos, elegí "Completar y reemplazar".` : 'Lo cargado ya está igual que en la copia.'}</p> : <>
        <dl className="stats"><div><dt>Perfumes con cambios</dt><dd>{good.filter(i => !i.isNew).length}</dd></div><div><dt>Perfumes nuevos</dt><dd>{good.filter(i => i.isNew).length}</dd></div><div><dt>Ya están iguales</dt><dd>{r.same}</dd></div><div><dt>Datos que se pisan</dt><dd>{over}</dd></div></dl>
        {r.items.some(i => i.bad) && <div className="box"><b>No se pueden traer:</b><ul className="issues">{r.items.filter(i => i.bad).map(i => <li key={i.p.slug}>{title(i.p)}: {i.bad}</li>)}</ul></div>}
        {hidden.length > 0 && <p className="hint adm-note">{plural(hidden.length)} sin precio o sin stock {hidden.length === 1 ? 'entra' : 'entran'} sin publicar: {hidden.slice(0, 6).map(i => title(i.p)).join(', ')}{hidden.length > 6 && '…'}</p>}
        {good.length > 0 && <details className="box" open={good.length < 9}><summary>{plural(chosen.length)} para traer</summary><label className="ck"><input type="checkbox" checked={chosen.length === good.length} onChange={ev => setOff(ev.target.checked ? [] : good.map(i => i.p.slug))} />Elegir todos</label><ul className="diff">{good.map(i => <li key={i.p.slug}><label className="ck"><input type="checkbox" checked={!off.includes(i.p.slug)} onChange={ev => setOff(l => ev.target.checked ? l.filter(s => s !== i.p.slug) : [...l, i.p.slug])} />{title(i.p)}</label><span>{i.isNew ? 'Nuevo' : i.fields.map(f => <span key={f.k}>{NAMES[f.k] ?? f.k}: {!f.fill && <><s>{show(f.k, f.a)}</s> </>}<b>{show(f.k, f.b)}</b></span>)}</span></li>)}</ul></details>}
        {r.sections.length > 0 && <div className="box"><b>Contenido de la página</b>{r.sections.map(s => <label className="ck" key={s.k}><input type="checkbox" checked={on(s)} onChange={ev => setSecs(x => ({ ...x, [s.k]: ev.target.checked }))} />{SECTIONS[s.k]}{!s.fresh && <small> (reemplaza lo que editaste acá)</small>}</label>)}</div>}</>}
      <div className="row"><button className="btn" disabled={busy || !!step || !total} onClick={() => setAsk(true)}>Traer lo elegido</button><button className="btn ghost" disabled={busy} onClick={reset}>Cerrar</button></div></div>}
    {ask && <Confirm title="¿Traer estos datos?" yes="Traer" close={() => setAsk(false)} onYes={go}><p>{[chosen.length && plural(chosen.length), sections.length && (sections.length === 1 ? '1 sección de la página' : `${sections.length} secciones de la página`)].filter(Boolean).join(' y ')}. {over || sections.length && replace ? 'Se reemplaza lo que marcaste y después lo podés deshacer.' : 'No se pisa ningún dato de los perfumes, y después lo podés deshacer.'}</p></Confirm>}
    {revert && undo && <Confirm title="¿Deshacer?" yes="Deshacer" close={() => setRevert(false)} onYes={back}><p>Vuelve lo que había antes de abrir la copia. Lo que cambió después no se pisa: te lo mostramos.</p></Confirm>}</>
}
