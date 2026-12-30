// Lo que este navegador recuerda del panel: cuándo se guardó, la última copia y la última importación. No son datos de la tienda.
export interface Copy { at: string; mark: string; products: number; photos: number }
export interface LastImport { at: string; file: string; applied: number; omitted: number; issues: string[]; undone?: boolean }
const SAVED = 'muri-guardado-1', COPY = 'muri-copia-1', IMPORT = 'muri-importacion-1'
const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* sin lugar o sin permiso: es solo un recordatorio */ } }
export const savedAt = () => get<string>(SAVED), stampSaved = () => put(SAVED, new Date().toISOString())
export const lastCopy = () => get<Copy>(COPY), noteCopy = (c: Copy) => put(COPY, c)
export const lastImport = () => get<LastImport>(IMPORT), noteImport = (i: LastImport) => put(IMPORT, i)
export const forget = () => { try { [SAVED, IMPORT].forEach(k => localStorage.removeItem(k)) } catch { /* nada */ } }
/** Hay navegadores y modos privados que no dejan guardar nada: ahí todo se pierde al recargar, y hay que decirlo. */
export const canKeep = (() => { let v: boolean | undefined; return () => v ??= (() => { try { localStorage.setItem('muri-prueba', '1'); localStorage.removeItem('muri-prueba'); return true } catch (e) { return (e as Error).name === 'QuotaExceededError' } })() })()
/** Lugar ocupado, de 0 a 1. El límite habitual de los navegadores es de unos 5 millones de letras por sitio. */
export const room = () => { try { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; n += k.length + (localStorage.getItem(k)?.length ?? 0) } return Math.min(1, n / 5_200_000) } catch { return 0 } }
/** Número de visita en este navegador: hace rotar las imágenes. Vale para toda la visita, así nada cambia al ir y volver. Si no se puede guardar, sale al azar. */
export const visit = (() => { let v: number | undefined; return () => v ??= (() => { try { const n = (Number(localStorage.getItem('muri-visita')) || 0) % 1000; localStorage.setItem('muri-visita', String(n + 1)); return n } catch { return Math.floor(Math.random() * 1000) } })() })()
/** De varias imágenes, la que toca en esta visita. */
export const turn = <T,>(l: T[]) => l[visit() % l.length]
export const when = (s: string) => { const d = new Date(s), h = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }); return d.toDateString() === new Date().toDateString() ? `hoy a las ${h}` : `el ${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric', year: 'numeric' })} a las ${h}` }
