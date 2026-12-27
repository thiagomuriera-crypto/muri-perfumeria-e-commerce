import { useMemo, useState } from 'react'
import { Icon } from '../components/ui.tsx'
import { api, errorText } from '../lib/api.ts'
import { LABEL, TARGETS, fromBackup, parseCsv, parseRows, plan, readHeader, toBackup, toCsv, type Cell, type Column, type Item, type Key } from '../lib/importer.ts'
import { inverse, type Change } from '../lib/products.ts'
import { money, plural, title } from '../lib/util.ts'
import { Confirm, download, type Data, type Run } from './kit.tsx'
type Sheet = { sheet: string; data: Cell[][] }
const day = () => new Date().toLocaleDateString('sv-SE'), show = (k: string, v: unknown) => v == null ? 'sin dato' : /price/.test(k) ? money(v as number) : v === true ? 'sí' : v === false ? 'no' : String(v)

export function Import({ data, run, busy }: { data: Data; run: Run; busy: boolean }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null), [at, setAt] = useState(0), [cols, setCols] = useState<Column[]>([]), [head, setHead] = useState(0), [file, setFile] = useState(''), [round, setRound] = useState(true), [offers, setOffers] = useState(false), [e, setE] = useState(''), [ask, setAsk] = useState<Change[] | null>(null), [undo, setUndo] = useState<Change[] | null>(null)
  const [back, setBack] = useState<{ text: string; name: string } | null>(null), [withStock, setWithStock] = useState(false)
  const pick = (l: Sheet[], i: number) => { const h = readHeader(l[i].data); setAt(i); setHead(h.at); setCols(h.cols) }
  const reset = () => { setSheets(null); setBack(null); setOffers(false); setE('') }
  async function read(f?: File) {
    if (!f) return; reset(); setUndo(null); setFile(f.name)
    try {
      if (f.size > 8e6) throw new Error('El archivo supera los 8 MB.'); let l: Sheet[]
      if (/\.csv$/i.test(f.name)) l = [{ sheet: 'CSV', data: parseCsv(await f.text()) }]
      else if (/\.xlsx$/i.test(f.name)) { const { default: xl } = await import('read-excel-file/browser'); try { l = await xl(f) as unknown as Sheet[] } catch { throw new Error('No pudimos abrir el archivo. Probá guardarlo de nuevo como .xlsx.') } }
      else throw new Error('Usá un archivo .xlsx o .csv.')
      l = l.filter(s => s.data.length > 1); if (!l.length) throw new Error('El archivo no tiene filas para leer.')
      setSheets(l); pick(l, Math.max(0, l.findIndex(s => readHeader(s.data).found)))
    } catch (x) { setE(errorText(x)) }
  }
  const { r, bad } = useMemo(() => { if (!sheets) return { r: null, bad: '' }; try { return { r: plan(parseRows(sheets[at].data, { at: head, cols }), data.products, round, data.categories, offers), bad: '' } } catch (x) { return { r: null, bad: errorText(x) } } }, [sheets, at, head, cols, round, offers, data])
  const rec = useMemo(() => { if (!back) return null; try { return { ch: fromBackup(back.text, data.products, data.categories, withStock), bad: '' } } catch (x) { return { ch: [], bad: errorText(x) } } }, [back, withStock, data])
  const go = async (ch: Change[], msg: string, keep = true) => { if (await run(async () => (await api()).saveProducts(ch), msg)) { reset(); setUndo(keep ? inverse(ch) : null) } }
  const backup = () => download(`muri-respaldo-${day()}.json`, toBackup(data.products, new Date().toISOString()), 'application/json')
  const lines = (l: Item[]) => <ul className="diff">{l.map(x => <li key={x.p.slug}><b>{title(x.p)}</b><small>Fila {x.line}</small><span>{x.fields.map(f => <span key={f.k}>{LABEL[f.k] ?? f.k}: {f.a !== null && <><s>{show(f.k, f.a)}</s> </>}<b>{show(f.k, f.b)}</b></span>)}</span></li>)}</ul>
  return <><h1>Importar y exportar</h1>
    {undo && <div className="box undo" role="status"><span><b>Importación aplicada: {plural(undo.length)}.</b> Si algo no quedó como esperabas, podés volver atrás.</span><button className="btn ghost small" disabled={busy} onClick={() => go(undo, 'Importación deshecha.', false)}>Deshacer</button></div>}
    <div className="box"><h2>Subir planilla</h2><p>Podés usar tu planilla de costos tal como está: <b>los costos y las ganancias no se leen ni se guardan.</b> Nada cambia hasta que revises y confirmes.</p>
      <div className="row"><label className="btn"><Icon n="plus" />Elegir archivo<input id="imp" type="file" accept=".xlsx,.csv" className="vh" onChange={ev => { read(ev.target.files?.[0]); ev.target.value = '' }} /></label><label className="ck"><input type="checkbox" checked={round} onChange={ev => setRound(ev.target.checked)} />Redondear precios a $100</label></div></div>
    {e && <p className="error" role="alert">{e}</p>}
    {sheets && <><h2>{file}</h2>{sheets.length > 1 && <label className="fld sheet-pick">Hoja<select value={at} onChange={ev => pick(sheets, Number(ev.target.value))}>{sheets.map((s, i) => <option key={i} value={i}>{s.sheet}</option>)}</select></label>}
      <details className="box cols" open={!!bad}><summary>Columnas: {cols.filter(c => c.key).length} se usan, {cols.filter(c => !c.key).length} se ignoran</summary><ul>{cols.map(c => <li key={c.i}><span><b>{c.head || `Columna ${c.i + 1}`}</b><small>{c.locked ? 'Dato privado: no se lee' : c.sample && `Ej.: ${c.sample}`}</small></span>{c.locked ? <em>Bloqueada</em> : <select aria-label={`Dato de la columna ${c.head || c.i + 1}`} value={c.key} onChange={ev => setCols(l => l.map(x => x.i === c.i ? { ...x, key: ev.target.value as Key | '' } : x))}><option value="">Ignorar</option>{Object.entries(TARGETS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</li>)}</ul></details>
      {bad && <p className="error" role="alert">{bad}</p>}</>}
    {r && <><dl className="stats"><div><dt>Se actualizan</dt><dd>{r.update.length}</dd></div><div><dt>Nuevos, sin publicar</dt><dd>{r.create.length}</dd></div><div><dt>Sin cambios</dt><dd>{r.unchanged}</dd></div><div><dt>Con problemas</dt><dd>{r.issues.length}</dd></div></dl>
      {r.issues.length > 0 && <div className="box"><b>Estas filas no se importan:</b><ul className="issues">{r.issues.map(x => <li key={x}>{x}</li>)}</ul></div>}
      {r.update.length > 0 && <details className="box" open={r.update.length < 6}><summary>Ver qué cambia en {plural(r.update.length)}</summary>{lines(r.update)}</details>}{r.create.length > 0 && <details className="box" open={r.create.length < 6}><summary>Ver {r.create.length === 1 ? 'el perfume nuevo' : `los ${r.create.length} perfumes nuevos`}</summary>{lines(r.create)}</details>}
      {r.offers && <label className="ck"><input type="checkbox" checked={offers} onChange={ev => setOffers(ev.target.checked)} />Las ofertas de la planilla son reales y están vigentes</label>}
      <p className="hint adm-note">Las celdas vacías no borran datos. Se aplica todo junto: si algo falla, no se guarda nada.</p>
      <div className="row"><button className="btn" disabled={busy || r.offers && !offers || !r.update.length && !r.create.length} onClick={() => setAsk([...r.update, ...r.create].map(x => x.change))}>Aplicar importación</button><button className="btn ghost" onClick={reset}>Descartar</button></div></>}
    <div className="box" style={{ marginTop: 24 }}><h2>Descargar y recuperar</h2><p>El respaldo guarda los perfumes con todos sus datos públicos. No incluye costos, pedidos ni datos de clientes.</p><div className="row"><button className="btn ghost small" onClick={backup}>Descargar respaldo</button><button className="btn ghost small" onClick={() => download(`muri-catalogo-${day()}.csv`, toCsv(data.products), 'text/csv')}>Descargar planilla</button><label className="btn ghost small">Recuperar un respaldo<input id="rec" type="file" accept=".json" className="vh" onChange={async ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (!f) return; reset(); setUndo(null); if (f.size > 40e6) return setE('El archivo supera los 40 MB.'); setBack({ text: await f.text(), name: f.name }) }} /></label></div>
      {rec && (rec.bad ? <p className="error" role="alert">{rec.bad}</p> : <div className="rec"><p><b>{back!.name}:</b> {rec.ch.length ? `cambia ${plural(rec.ch.length)}. Lo que creaste después queda como está.` : 'el catálogo ya está igual.'}</p><label className="ck"><input type="checkbox" checked={withStock} onChange={ev => setWithStock(ev.target.checked)} />Recuperar también el stock (pisa lo vendido desde entonces)</label><button className="btn small" disabled={busy || !rec.ch.length} onClick={() => setAsk(rec.ch)}>Recuperar</button></div>)}</div>
    {ask && <Confirm title={`¿Aplicar cambios a ${plural(ask.length)}?`} yes="Aplicar" close={() => setAsk(null)} onYes={() => go(ask, back ? 'Respaldo recuperado.' : 'Importación lista.')}><p>Se guarda todo junto y después lo podés deshacer. Si querés una copia de cómo está hoy, <button type="button" className="link" onClick={backup}>descargá un respaldo</button>.</p></Confirm>}</>
}
