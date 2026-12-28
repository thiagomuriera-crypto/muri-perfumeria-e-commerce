import { useMemo, useState } from 'react'
import { Icon } from '../components/ui.tsx'
import { api, errorText } from '../lib/api.ts'
import { LABEL, TARGETS, parseCsv, parseRows, plan, priceSheet, readHeader, stockSheet, toCsv, type Cell, type Column, type Item, type Key } from '../lib/importer.ts'
import { noteImport, lastImport } from '../lib/local.ts'
import { undoable, type Change } from '../lib/products.ts'
import { money, plural, title } from '../lib/util.ts'
import type { CopyState } from './copia.tsx'
import { Confirm, useSave, type Data, type Run } from './kit.tsx'
type Sheet = { sheet: string; data: Cell[][] }
const day = () => new Date().toLocaleDateString('sv-SE'), show = (k: string, v: unknown) => v == null ? 'sin dato' : /price/.test(k) ? money(v as number) : v === true ? 'sí' : v === false ? 'no' : String(v)

export function Import({ data, run, busy, copy }: { data: Data; run: Run; busy: boolean; copy: CopyState }) {
  const save = useSave(), noStock = data.products.filter(p => p.stock == null)
  const [sheets, setSheets] = useState<Sheet[] | null>(null), [at, setAt] = useState(0), [cols, setCols] = useState<Column[]>([]), [head, setHead] = useState(0), [file, setFile] = useState(''), [offers, setOffers] = useState(false), [e, setE] = useState(''), [ask, setAsk] = useState(false), [undo, setUndo] = useState<Change[] | null>(null), [skipped, setSkipped] = useState<string[]>([]), [revert, setRevert] = useState(false)
  const pick = (l: Sheet[], i: number) => { const h = readHeader(l[i].data); setAt(i); setHead(h.at); setCols(h.cols) }
  const reset = () => { setSheets(null); setOffers(false); setE(''); setSkipped([]) }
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
  const { r, bad } = useMemo(() => { if (!sheets) return { r: null, bad: '' }; try { return { r: plan(parseRows(sheets[at].data, { at: head, cols }), data.products, data.categories, offers), bad: '' } } catch (x) { return { r: null, bad: errorText(x) } } }, [sheets, at, head, cols, offers, data])
  const go = async (ch: Change[]) => { if (await run(async () => { await (await api()).saveProducts(ch); noteImport({ at: new Date().toISOString(), file, applied: ch.length, omitted: r!.omitted.length, issues: r!.issues.slice(0, 80) }) }, 'Importación lista.')) { reset(); setUndo(ch) } }
  // Se calcula con lo que hay guardado en este momento: una venta o una edición posterior no se pisan.
  const back2 = async () => { let left: string[] = []; if (await run(async () => { const a = await api(), u = undoable(undo!, (await a.load(true)).products); left = u.skipped; if (u.changes.length) await a.saveProducts(u.changes); const i = lastImport(); if (i) noteImport({ ...i, undone: true }) }, 'Listo. Volvió lo que no había cambiado después.')) { setUndo(null); setSkipped(left) } }
  const list = r ? [...r.update, ...r.create].map(x => x.change) : []
  const lines = (l: Item[]) => <ul className="diff">{l.map(x => <li key={x.p.slug}><b>{title(x.p)}</b><small>Fila {x.line}</small><span>{x.fields.map(f => <span key={f.k}>{LABEL[f.k] ?? f.k}: {f.a !== null && <><s>{show(f.k, f.a)}</s> </>}<b>{show(f.k, f.b)}</b></span>)}</span></li>)}</ul>
  return <><h1>Importar</h1>
    {undo && <div className="box undo" role="status"><span><b>Importación aplicada: {plural(undo.length)}.</b> Si algo no quedó como esperabas, podés volver atrás.</span><button className="btn ghost small" disabled={busy} onClick={() => setRevert(true)}>Deshacer</button></div>}
    {skipped.length > 0 && <div className="box" role="status"><b>Esto no se tocó porque cambió después:</b><ul className="issues">{skipped.map(x => <li key={x}>{x}</li>)}</ul></div>}
    <div className="box"><h2>Subir planilla</h2><p>Podés usar tu planilla de costos tal como está: <b>los costos y las ganancias no se leen ni se guardan.</b> Los precios entran con sus centavos, sin redondear. Nada cambia hasta que revises y confirmes.</p>
      <div className="row"><label className="btn"><Icon n="plus" />Elegir archivo<input id="imp" type="file" accept=".xlsx,.csv" className="vh" onChange={ev => { read(ev.target.files?.[0]); ev.target.value = '' }} /></label></div></div>
    {e && <p className="error" role="alert">{e}</p>}
    {sheets && <><h2>{file}</h2>{sheets.length > 1 && <label className="fld sheet-pick">Hoja<select value={at} onChange={ev => pick(sheets, Number(ev.target.value))}>{sheets.map((s, i) => <option key={i} value={i}>{s.sheet}</option>)}</select></label>}
      <details className="box cols" open={!!bad}><summary>Columnas: {cols.filter(c => c.key).length} se usan, {cols.filter(c => !c.key).length} se ignoran</summary><ul>{cols.map(c => <li key={c.i}><span><b>{c.head || `Columna ${c.i + 1}`}</b><small>{c.locked ? 'Dato privado: no se lee' : c.sample && `Ej.: ${c.sample}`}</small></span>{c.locked ? <em>Bloqueada</em> : <select aria-label={`Dato de la columna ${c.head || c.i + 1}`} value={c.key} onChange={ev => setCols(l => l.map(x => x.i === c.i ? { ...x, key: ev.target.value as Key | '' } : x))}><option value="">Ignorar</option>{Object.entries(TARGETS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</li>)}</ul></details>
      {bad && <p className="error" role="alert">{bad}</p>}</>}
    {r && <><dl className="stats"><div><dt>Se actualizan</dt><dd>{r.update.length}</dd></div><div><dt>Nuevos, sin publicar</dt><dd>{r.create.length}</dd></div><div><dt>Sin cambios</dt><dd>{r.unchanged}</dd></div><div><dt>Filas omitidas</dt><dd>{r.omitted.length}</dd></div></dl>
      {r.issues.length > 0 && <div className="box"><b>{r.omitted.length === 1 ? 'Esta fila se omite' : `Estas ${r.omitted.length} filas se omiten`}, no {r.omitted.length === 1 ? 'cambia' : 'cambian'} nada:</b><ul className="issues">{r.issues.map(x => <li key={x}>{x}</li>)}</ul></div>}
      {r.notes.length > 0 && <div className="box"><b>Revisá antes de aplicar:</b><ul className="issues">{r.notes.map(x => <li key={x}>{x}</li>)}</ul></div>}
      {r.update.length > 0 && <details className="box" open={r.update.length < 6}><summary>Se aplican cambios en {plural(r.update.length)}</summary>{lines(r.update)}</details>}{r.create.length > 0 && <details className="box" open={r.create.length < 6}><summary>Se {r.create.length === 1 ? 'crea 1 perfume' : `crean ${r.create.length} perfumes`}, sin publicar</summary>{lines(r.create)}</details>}
      {cols.some(c => c.key === 'advanced') && !data.content.settings.advanced_on && <p className="hint adm-note">El precio desde 6 se guarda, pero no se usa: ese escalón está apagado en Contenido.</p>}
      {r.offers && <label className="ck"><input type="checkbox" checked={offers} onChange={ev => setOffers(ev.target.checked)} />Las ofertas de la planilla son reales y están vigentes</label>}
      <p className="hint adm-note">Las celdas vacías no borran datos. Se aplica todo junto: si algo falla, no se guarda nada.</p>
      <div className="row"><button className="btn" disabled={busy || r.offers && !offers || !r.update.length && !r.create.length} onClick={() => setAsk(true)}>Aplicar importación</button><button className="btn ghost" onClick={reset}>Descartar</button></div></>}
    <div className="box" style={{ marginTop: 24 }}><h2>Planillas para completar</h2><p>Completá la última columna en Excel y subila acá arriba. Lo vacío no cambia nada, así que podés cargar de a tandas: la próxima planilla trae solo lo que falte. En stock, 0 quiere decir que no hay.</p><div className="row">{noStock.length > 0 && noStock.length < data.products.length && <button className="btn ghost small" onClick={() => save('muri-stock-faltante.csv', stockSheet(noStock))}>Stock que falta ({noStock.length})</button>}<button className="btn ghost small" onClick={() => save('muri-stock.csv', stockSheet(data.products))}>Planilla de stock</button>{data.products.some(p => p.price_retail == null) && <button className="btn ghost small" onClick={() => save('muri-precios-faltantes.csv', priceSheet(data.products))}>Precios que faltan</button>}<button className="btn ghost small" onClick={() => save(`muri-catalogo-${day()}.csv`, toCsv(data.products))}>Catálogo completo</button></div></div>
    {revert && undo && <Confirm title="¿Deshacer la importación?" yes="Deshacer" close={() => setRevert(false)} onYes={back2}><p>Vuelve lo que cambió la importación. Lo que se vendió o editó después no se pisa: te lo mostramos.</p></Confirm>}
    {ask && <Confirm title={`¿Aplicar cambios a ${plural(list.length)}?`} yes="Aplicar" close={() => setAsk(false)} onYes={() => go(list)}>{r && r.omitted.length > 0 && <p><b>{r.omitted.length === 1 ? `La fila ${r.omitted[0]} se omite` : `Se omiten ${r.omitted.length} filas: ${r.omitted.slice(0, 12).join(', ')}${r.omitted.length > 12 ? '…' : ''}`}.</b></p>}<p>Se guarda todo junto y después lo podés deshacer. Si querés, antes <button type="button" className="link" disabled={copy.busy} onClick={copy.make}>guardá una copia</button> de cómo está hoy.{copy.error && ` ${copy.error}`}</p></Confirm>}</>
}
