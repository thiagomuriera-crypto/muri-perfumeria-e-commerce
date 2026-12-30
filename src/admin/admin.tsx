import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import './admin.css'
import { Icon, Logo } from '../components/ui.tsx'
import { AUTH, IS_DEMO, IS_STAGING, IS_TEST, api, errorText, resetDemo } from '../lib/api.ts'
import { useStore } from '../lib/store.tsx'
import type { OrderStats } from '../lib/types.ts'
import { plural, slugify } from '../lib/util.ts'
import { ContentTab } from './contenido.tsx'
import { Import } from './importar.tsx'
import { CopyTab, useCopy } from './copia.tsx'
import { Confirm, type Data, type Drafts, type Run } from './kit.tsx'
import { Prep } from './preparacion.tsx'
import { Photos } from './fotos.tsx'
import { Orders } from './pedidos.tsx'
import { Products, type Edits } from './productos.tsx'

const TABS = ['Puesta a punto', 'Pedidos', 'Productos', 'Importar', 'Fotos', 'Categorías', 'Contenido', 'Copia'] as const

export default function Admin() {
  const [state, setState] = useState<'?' | 'in' | 'out'>('?')
  useEffect(() => {
    document.title = 'Panel | MURI'; let m = document.querySelector('meta[name=robots]'); if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'robots'); document.head.append(m) } m.setAttribute('content', 'noindex')
    api().then(a => a.session()).then(v => setState(v ? 'in' : 'out'), () => setState('out'))
  }, [])
  const out = async () => { try { await (await api()).logout() } catch { /* sin conexión: igual se cierra acá */ } setState('out') }
  return state === '?' ? <div className="boot"><i className="spin" /></div> : state === 'in' ? <Panel out={out} /> : <Login onOk={() => setState('in')} />
}
function Login({ onOk }: { onOk: () => void }) {
  const [e, setE] = useState(''), [busy, setBusy] = useState(false)
  async function go(ev: FormEvent<HTMLFormElement>) { ev.preventDefault(); const f = new FormData(ev.currentTarget); setBusy(true); setE(''); try { await (await api()).login(String(f.get('email')), String(f.get('password'))); onOk() } catch (x) { setE(errorText(x)) } finally { setBusy(false) } }
  return <main className="login"><form onSubmit={go}><Logo /><label>Correo<input name="email" type="email" autoComplete="username" required /></label><label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>{e && <p className="error" role="alert">{e}</p>}<button className="btn" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button></form></main>
}
function Panel({ out }: { out: () => void }) {
  const { reload, toast, toasts } = useStore(), [tab, setTab] = useState<typeof TABS[number]>(IS_TEST ? 'Puesta a punto' : 'Pedidos'), [data, setData] = useState<Data | null>(null), [stats, setStats] = useState<OrderStats>({ all: 0, pending: 0, confirmed: 0, sold: 0 }), [tick, setTick] = useState(0), [seek, setSeek] = useState(''), [flt, setFlt] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false)
  const [edits, setEdits] = useState<Edits>({}), drafts = useRef<Drafts>(new Map()), lock = useRef(false), dirty = Object.keys(edits).length > 0, copy = useCopy(data, dirty)
  const load = useCallback(async () => { const a = await api(); const [d, o] = await Promise.all([a.load(true), a.orderStats()]); setData(d); setStats(o); setTick(n => n + 1); await reload() }, [reload]), start = useCallback(() => { setErr(''); load().catch(e => setErr(errorText(e))) }, [load])
  useEffect(start, [start])
  useEffect(() => { const f = (e: BeforeUnloadEvent) => { if (dirty || drafts.current.size) e.preventDefault() }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [dirty])
  // Una operación por vez. Después de guardar, o si falló, se vuelve a leer: en pantalla queda lo que hay guardado.
  const run: Run = async (f, ok) => {
    if (lock.current) return false; lock.current = true; setBusy(true); setErr('')
    try {
      try { await f() } catch (e) { setErr(errorText(e)); scrollTo({ top: 0, behavior: 'smooth' }); await load().catch(() => { }); return false }
      if (ok) toast(ok); try { await load() } catch { setErr('Se guardó, pero no pudimos actualizar la pantalla. Revisá la conexión y tocá Actualizar.') } return true
    } finally { lock.current = false; setBusy(false) }
  }
  const go = (t: typeof TABS[number]) => { setTab(t); setErr(''); setSeek(''); setFlt('') }, name = (t: string) => `${t}${t === 'Pedidos' && stats.pending ? ` (${stats.pending})` : ''}${t === 'Productos' && dirty || t === 'Copia' && copy.stale ? ' •' : ''}`
  return <div className="adm" aria-busy={busy}><nav className="adm-side" aria-label="Panel"><Logo /><select className="adm-sel" aria-label="Sección del panel" value={tab} onChange={e => go(e.target.value as typeof tab)}>{TABS.map(t => <option key={t} value={t}>{name(t)}</option>)}</select>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>{name(t)}</button>)}<span className="sp" /><Link to="/">Ver la tienda</Link>{!IS_DEMO && <button className="exit" onClick={out}>Cerrar sesión</button>}</nav>
    <main className="adm-main">{IS_DEMO && <div className="adm-demo"><span><b>Panel de demostración.</b> Guarda solo en este navegador. Nada de esto pasa a la tienda real por su cuenta.</span><button className="btn ghost small" onClick={() => setAsk(true)}>Restaurar datos iniciales</button></div>}{IS_STAGING && <div className="adm-demo"><span><b>Panel del sitio de prueba.</b> Trabaja sobre la base de prueba, no sobre la tienda. No cargues datos de clientes ni el WhatsApp real.</span></div>}
      {err && <div className="error adm-err" role="alert"><span>{err}</span>{err === AUTH && !IS_DEMO ? <button className="link" onClick={out}>Ingresar</button> : <button className="link" onClick={start}>Actualizar</button>}</div>}
      {!data ? !err && <div className="boot"><i className="spin" /></div> : tab === 'Puesta a punto' ? <Prep data={data} copy={copy} go={(t, f) => { go(t); setFlt(f ?? '') }} /> : tab === 'Copia' ? <CopyTab data={data} run={run} busy={busy} copy={copy} /> : tab === 'Pedidos' ? <Orders stats={stats} tick={tick} products={data.products} run={run} busy={busy} fix={t => { go('Productos'); setSeek(t) }} /> : tab === 'Productos' ? <Products key={seek + flt} seek={seek} filter={flt} data={data} run={run} busy={busy} edits={edits} setEdits={setEdits} refresh={load} /> : tab === 'Importar' ? <Import data={data} run={run} busy={busy} copy={copy} /> : tab === 'Fotos' ? <Photos data={data} run={run} busy={busy} /> : tab === 'Categorías' ? <Cats data={data} run={run} /> : <ContentTab cats={data.categories} c={data.content} products={data.products} run={run} drafts={drafts.current} />}</main>
    {ask && <Confirm title="¿Restaurar los datos iniciales?" yes="Restaurar" close={() => setAsk(false)} onYes={() => { resetDemo(); setEdits({}); drafts.current.clear(); run(async () => { }, 'Datos iniciales restaurados.') }}><p>Se borran los cambios y los pedidos de prueba de este navegador.</p>{copy.stale && <p><b>Hay cambios que no están en ninguna copia y no se pueden recuperar.</b> <button type="button" className="link" disabled={copy.busy} onClick={copy.make}>Guardar una copia</button></p>}{copy.error && <p className="error">{copy.error}</p>}</Confirm>}
    <div className="toasts" role="status">{toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}</div></div>
}
function Cats({ data, run }: { data: Data; run: Run }) {
  const [l, setL] = useState(data.categories), [n, setN] = useState('')
  return <><h1>Categorías</h1><div className="box">{l.map((c, i) => <div className="adm-bar" key={c.slug}><input aria-label={`Nombre de ${c.slug}`} maxLength={60} value={c.name} onChange={e => setL(l.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /><span>{plural(data.products.filter(p => p.category === c.slug).length)}</span><button className="ico" disabled={data.products.some(p => p.category === c.slug)} title="Solo se elimina una categoría vacía" aria-label={`Eliminar ${c.name}`} onClick={() => setL(l.filter((_, j) => j !== i))}><Icon n="trash" /></button></div>)}
    <form className="adm-bar" onSubmit={e => { e.preventDefault(); const slug = slugify(n); if (slug.length > 1 && !l.some(c => c.slug === slug)) { setL([...l, { slug, name: n.trim(), position: l.length + 1 }]); setN('') } }}><input aria-label="Nueva categoría" placeholder="Nueva categoría" value={n} onChange={e => setN(e.target.value)} /><button className="btn ghost small">Agregar</button></form></div><button className="btn" onClick={() => run(async () => (await api()).saveCategories(l, data.categories.filter(c => !l.some(x => x.slug === c.slug)).map(c => c.slug)), 'Categorías guardadas.')}>Guardar categorías</button></>
}
