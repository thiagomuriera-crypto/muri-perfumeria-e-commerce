import { useEffect, useState, type ReactNode } from 'react'
import { Icon, useDialog } from '../components/ui.tsx'
import { IS_PREVIEW, api, errorText } from '../lib/api.ts'
import { useStore } from '../lib/store.tsx'
import type { Category, Content, Product } from '../lib/types.ts'
import { asset } from '../lib/util.ts'
export type Run = (f: () => Promise<unknown>, ok?: string) => Promise<boolean>
export type Data = { products: Product[]; categories: Category[]; content: Content }
/** Lo que se está editando en Contenido, para no perderlo al cambiar de pestaña. */
export type Drafts = Map<string, unknown>
export const cap = (s: string) => s && s[0].toUpperCase() + s.slice(1)
/** Diálogo que existe solo mientras está abierto: al cerrarse, el foco vuelve a donde estaba. */
export function useModal(close: () => void) {
  const [from] = useState(() => document.activeElement as HTMLElement | null); useEffect(() => () => { setTimeout(() => { if (from?.isConnected && (!document.activeElement || document.activeElement === document.body)) from.focus() }) }, [from])
  return useDialog(true, close)
}
export function Confirm({ title, children, yes, onYes, close }: { title: string; children: ReactNode; yes: string; onYes: () => void; close: () => void }) {
  return <dialog className="confirm" {...useModal(close)} role="alertdialog" aria-labelledby="ask-t" aria-describedby="ask-d"><h2 id="ask-t">{title}</h2><div id="ask-d">{children}</div><div className="row"><button type="button" className="btn ghost" autoFocus onClick={close}>Volver</button><button type="button" className="btn" onClick={() => { close(); onYes() }}>{yes}</button></div></dialog>
}
// La vista previa privada corre en un marco que bloquea las descargas comunes: ahí se pide permiso con su propia función.
type Saver = { save(r: { filename: string; data: Blob }): Promise<unknown> }
const saver: Promise<Saver | null | undefined> = IS_PREVIEW ? (async () => (globalThis as { claude?: { use?: (n: string) => Promise<Saver | null> } }).claude?.use?.('downloads'))().catch(() => null) : Promise.resolve(undefined)
const REASON: Record<string, string> = { declined: 'No se guardó: el guardado se canceló.', rate_limited: 'Ya hay un guardado en curso. Esperá un momento y probá de nuevo.', too_large: 'El archivo es demasiado grande para esta vista. Abrila en la computadora.' }
/** Termina bien solo si el archivo se entregó. Si no se pudo, lo dice: nunca da por guardado algo que no salió. */
export async function saveFile(name: string, data: Blob) {
  const s = await Promise.race([saver, new Promise<null>(r => setTimeout(() => r(null), 8000))])
  if (s) { try { await s.save({ filename: name, data }) } catch (e) { throw new Error(REASON[(e as { code?: string })?.code ?? ''] ?? 'Esta vista no pudo guardar el archivo. Abrila en claude.ai desde el navegador de la computadora.') } return }
  if (s === null) throw new Error('Esta vista no permite guardar archivos. Abrila en claude.ai desde el navegador de la computadora.')
  const u = URL.createObjectURL(data), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000)
}
export function useSave() { const { toast } = useStore(); return (name: string, text: string) => saveFile(name, new Blob([text], { type: 'text/csv' })).catch(e => toast(errorText(e), true)) }
export function Pics({ list, onChange, max = 8, label, min }: { list: string[]; onChange: (l: string[]) => void; max?: number; label?: string; /** Tamaño mínimo que se exige (fotos de producto). */ min?: number }) {
  const [e, setE] = useState(''), [busy, setBusy] = useState(false)
  const load = async (fs: File[], put: (up: string[]) => string[]) => { if (!fs.length) return; setBusy(true); setE(''); const up: string[] = []; try { const a = await api(); try { for (const f of fs) up.push(await a.upload(f, min)) } catch (x) { await a.discard(up).catch(() => { }); throw x } onChange(put(up)) } catch (x) { setE(errorText(x)) } finally { setBusy(false) } }
  const files = (ev: React.ChangeEvent<HTMLInputElement>) => { const l = [...ev.target.files ?? []]; ev.target.value = ''; return l }, types = 'image/png,image/jpeg,image/webp'
  return <><div className={min ? 'pics prod' : 'pics'}>{list.map((s, i) => <div key={s}><img src={asset(s)} alt="" /><button type="button" className="ico" aria-label="Quitar imagen" onClick={() => onChange(list.filter((_, j) => j !== i))}><Icon n="trash" /></button><label className="link swap">Reemplazar<input type="file" aria-label={`Reemplazar imagen ${i + 1}`} accept={types} disabled={busy} onChange={ev => load(files(ev).slice(0, 1), up => list.map((x, j) => j === i ? up[0] : x))} /></label>{i > 0 && <button type="button" className="link" onClick={() => onChange([s, ...list.filter((_, j) => j !== i)])}>Principal</button>}</div>)}{list.length < max && <label>{busy ? 'Subiendo…' : 'Subir imagen'}<input type="file" aria-label={label ?? 'Subir imagen'} accept={types} multiple={max > 1} disabled={busy} onChange={ev => load(files(ev).slice(0, max - list.length), up => [...list, ...up])} /></label>}</div>{e && <p className="error" role="alert">{e}</p>}</>
}
