import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, Thumb } from '../components/ui.tsx'
import { api, errorText } from '../lib/api.ts'
import { MAX_PICS, MIN_SIDE, fileFor, matchFile, pendingCsv, photoChanges, repeated } from '../lib/photos.ts'
import { drawn, realPhoto, undoable, type Change } from '../lib/products.ts'
import { plural, shrink, title } from '../lib/util.ts'
import { Confirm, useSave, type Data, type Run } from './kit.tsx'
interface Item { id: string; file: File; url: string; hash: string; slug: string; n: number; bad: string }
const LIMIT = 80
const sha = async (f: File) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('')

export function Photos({ data, run, busy }: { data: Data; run: Run; busy: boolean }) {
  const keepFile = useSave(), [items, setItems] = useState<Item[]>([]), [reading, setReading] = useState(''), [add, setAdd] = useState(false), [ok, setOk] = useState(false), [ai, setAi] = useState(false), [e, setE] = useState(''), [undo, setUndo] = useState<Change[] | null>(null), [skipped, setSkipped] = useState<string[]>([]), [revert, setRevert] = useState(false), [q, setQ] = useState('')
  const all = useRef(items); all.current = items; useEffect(() => () => all.current.forEach(x => URL.revokeObjectURL(x.url)), [])
  const ill = data.products.filter(drawn).length, pending = data.products.filter(p => !realPhoto(p)).sort((a, b) => title(a).localeCompare(title(b), 'es')), slugs = useMemo(() => data.products.map(p => p.slug), [data]), by = new Map(data.products.map(p => [p.slug, p]))
  const same = repeated(items.filter(x => !x.bad)), use = items.filter(x => !x.bad && x.slug && !same.has(x.id)), names = new Map(items.map(x => [x.id, x.file.name])), targets = new Set(use.map(x => x.slug)), reset = () => { items.forEach(x => URL.revokeObjectURL(x.url)); setItems([]); setOk(false); setAi(false); setAdd(false); setE('') }
  async function read(files: File[]) {
    setE(''); setSkipped([]); setUndo(null); if (items.length + files.length > LIMIT) return setE(`Cargá hasta ${LIMIT} archivos por vez.`)
    for (const [i, file] of files.entries()) {
      setReading(`Revisando ${i + 1} de ${files.length}…`); const m = matchFile(file.name, slugs), x: Item = { id: crypto.randomUUID(), file, url: '', hash: '', slug: m?.slug ?? '', n: m?.n ?? 1, bad: '' }
      try { x.url = URL.createObjectURL(await shrink(file, 400, MIN_SIDE)); x.hash = await sha(file) } catch (z) { x.bad = errorText(z) }
      setItems(l => [...l, x])
    }
    setReading('')
  }
  async function save() {
    setE(''); const urls: string[] = []; let ch: Change[] = []
    // Primero la cuenta en seco: si no entra, no se sube nada.
    try { photoChanges(use.map(x => ({ slug: x.slug, n: x.n, url: x.id })), data.products, add, ai) } catch (z) { return setE(errorText(z)) }
    const done = await run(async () => {
      const a = await api()
      try { const up = []; for (const [i, x] of use.entries()) { setReading(`Subiendo ${i + 1} de ${use.length}…`); const url = await a.upload(x.file, MIN_SIDE); urls.push(url); up.push({ slug: x.slug, n: x.n, url }) } ch = photoChanges(up, data.products, add, ai); await a.saveProducts(ch) }
      catch (z) { await a.discard(urls).catch(() => { }); throw z } finally { setReading('') } // si algo falla, no quedan archivos sueltos
    }, `Fotos cargadas en ${plural(targets.size)}.`)
    if (done) { reset(); setUndo(ch) }
  }
  const back = async () => { let left: string[] = []; if (await run(async () => { const a = await api(), u = undoable(undo!, (await a.load(true)).products); left = u.skipped; if (u.changes.length) await a.saveProducts(u.changes) }, 'Listo. Volvieron las fotos anteriores.')) { setUndo(null); setSkipped(left) } }
  const set = (id: string, x: Partial<Item>) => setItems(l => l.map(y => y.id === id ? { ...y, ...x } : y)), work = busy || !!reading
  return <><h1>Fotos</h1><dl className="stats"><div><dt>Con foto real</dt><dd>{data.products.length - pending.length - ill}</dd></div>{ill > 0 && <div><dt>Con imagen ilustrativa</dt><dd>{ill}</dd></div>}<div><dt>Con foto pendiente</dt><dd>{pending.length}</dd></div></dl>
    {undo && <div className="box undo" role="status"><span><b>Fotos cargadas en {plural(undo.length)}.</b> Si algo no quedó bien, podés volver atrás.</span><button className="btn ghost small" disabled={work} onClick={() => setRevert(true)}>Deshacer</button></div>}
    {skipped.length > 0 && <div className="box" role="status"><b>Esto no se tocó porque cambió después:</b><ul className="issues">{skipped.map(x => <li key={x}>{x}</li>)}</ul></div>}
    <div className="box"><h2>Cargar varias fotos</h2><p>Nombrá cada archivo igual que en la lista de abajo, por ejemplo <code>lattafa-khamrah.jpg</code>. Para sumar otra vista: <code>lattafa-khamrah-2.jpg</code>. Si el nombre no coincide exacto, elegís el perfume a mano.</p><p className="hint">JPG, PNG o WebP, de {MIN_SIDE} px o más y hasta 20 MB. Se achican solas, sin recortar y sin la ubicación. En la tienda se ven enteras, sobre blanco.</p>
      <label className="btn"><Icon n="plus" />Elegir fotos<input id="fotos" type="file" className="vh" multiple accept="image/png,image/jpeg,image/webp" disabled={work} onChange={ev => { const f = [...ev.target.files ?? []]; ev.target.value = ''; read(f) }} /></label>{reading && <span className="hint reading" role="status">{reading}</span>}</div>
    {e && <p className="error" role="alert">{e}</p>}
    {items.length > 0 && <><h2>Revisá antes de cargar</h2><ul className="shots-list">{items.map(x => { const dup = same.get(x.id); return <li key={x.id} className={x.bad || dup ? 'no' : ''}><span className="shot-pic">{x.url && <img src={x.url} alt="" />}</span><div><b>{x.file.name}</b>{x.bad ? <p className="bad">{x.bad}</p> : dup ? <p className="bad">Es la misma imagen que {names.get(dup)}: no se carga.</p> : <div className="shot-to"><select aria-label={`Perfume de ${x.file.name}`} value={x.slug} disabled={work} onChange={ev => set(x.id, { slug: ev.target.value })}><option value="">Elegí el perfume…</option>{[...data.products].sort((a, b) => title(a).localeCompare(title(b), 'es')).map(p => <option key={p.slug} value={p.slug}>{title(p)}</option>)}</select><select aria-label={`Orden de ${x.file.name}`} value={x.n} disabled={work} onChange={ev => set(x.id, { n: Number(ev.target.value) })}>{Array.from({ length: MAX_PICS }, (_, i) => <option key={i} value={i + 1}>{i ? `Foto ${i + 1}` : 'Principal'}</option>)}</select></div>}{!x.bad && !dup && !x.slug && <p className="hint">Falta elegir el perfume: así no se carga.</p>}{x.slug && by.has(x.slug) && realPhoto(by.get(x.slug)!) && !add && <p className="hint">Reemplaza la foto actual.</p>}</div><button className="ico" disabled={work} aria-label={`Quitar ${x.file.name}`} onClick={() => { URL.revokeObjectURL(x.url); setItems(l => l.filter(y => y.id !== x.id)) }}><Icon n="trash" /></button></li> })}</ul>
      <div className="seg two" role="radiogroup" aria-label="Fotos que ya estaban">{[[false, 'Reemplazar las actuales'], [true, 'Sumar a las actuales']].map(([v, l]) => <label key={String(l)}><input type="radio" name="modo" checked={add === v} onChange={() => setAdd(v as boolean)} />{l}</label>)}</div>
      <label className="ck"><input type="checkbox" checked={ok} onChange={ev => setOk(ev.target.checked)} />Son de estos perfumes y tengo permiso para usarlas</label>
      <label className="ck"><input type="checkbox" checked={ai} onChange={ev => setAi(ev.target.checked)} />Están hechas o retocadas con IA: avisar que son ilustrativas</label>
      <div className="row"><button className="btn" disabled={work || !ok || !use.length} onClick={save}>{use.length ? `Cargar ${use.length} ${use.length === 1 ? 'foto' : 'fotos'} en ${plural(targets.size)}` : 'Cargar fotos'}</button><button className="btn ghost" disabled={work} onClick={reset}>Descartar</button></div>
      {items.length > use.length && <p className="hint">{items.length - use.length === 1 ? '1 archivo no se carga' : `${items.length - use.length} archivos no se cargan`}: mirá el motivo en la lista.</p>}</>}
    <div className="adm-h" style={{ marginTop: 28 }}><h2 style={{ margin: 0 }}>Fotos pendientes ({pending.length})</h2>{pending.length > 0 && <button className="btn ghost small" onClick={() => keepFile('muri-fotos-pendientes.csv', pendingCsv(pending))}>Descargar lista</button>}</div>
    {pending.length > 0 ? <><div className="adm-bar"><input type="search" aria-label="Buscar en pendientes" placeholder="Buscar perfume o marca" value={q} onChange={ev => setQ(ev.target.value)} /></div><ul className="pend">{pending.filter(p => title(p).toLowerCase().includes(q.trim().toLowerCase())).map(p => <li key={p.slug}><Thumb p={p} /><span><b>{title(p)}</b><small>{[p.concentration ?? 'concentración a verificar', p.ml ? p.ml + ' ml' : 'contenido a verificar'].join(', ')}{p.images.length > 0 && ' · tiene fotos sin confirmar'}</small></span><code>{fileFor(p)}</code></li>)}</ul></> : <p>{ill ? 'Todos los perfumes tienen imagen.' : 'Todos los perfumes tienen foto real.'}</p>}
    {revert && undo && <Confirm title="¿Deshacer la carga de fotos?" yes="Deshacer" close={() => setRevert(false)} onYes={back}><p>Vuelven las fotos que había antes. Lo que se editó después no se pisa.</p></Confirm>}</>
}
