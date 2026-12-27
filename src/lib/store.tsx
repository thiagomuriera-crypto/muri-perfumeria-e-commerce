import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from './api.ts'
import { tierFor, tierName, totals } from './pricing.ts'
import type { Category, Content, Line, Product } from './types.ts'
import { buyable } from './util.ts'

interface Toast { id: number; text: string; big?: boolean }
interface Store {
  products: Product[]; categories: Category[]; content: Content; reload: () => Promise<Product[]>
  lines: { product: Product; qty: number }[]; sum: ReturnType<typeof totals>; qtyOf: (slug: string) => number
  setQty: (slug: string, qty: number) => void; add: (p: Product, qty?: number, from?: Element | null) => void; clear: () => void
  cartOpen: boolean; setCartOpen: (v: boolean) => void; toasts: Toast[]; toast: (t: string, big?: boolean) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)
const KEY = 'muri-carrito-1'
const read = (): Line[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter(l => typeof l?.slug === 'string' && Number.isInteger(l.qty) && l.qty > 0 && l.qty < 1000) : [] } catch { return [] } }

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ products: Product[]; categories: Category[]; content: Content } | null>(null), [failed, setFailed] = useState(false)
  const [raw, setRaw] = useState<Line[]>(read), [cartOpen, setCartOpen] = useState(false), [toasts, setToasts] = useState<Toast[]>([])
  const reload = useCallback(async () => { const d = await (await api()).load(); setData(d); return d.products }, [])
  useEffect(() => { reload().catch(() => setFailed(true)) }, [reload])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(raw)) } catch { /* sin almacenamiento */ } }, [raw])
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === KEY) setRaw(read()) }; addEventListener('storage', f); return () => removeEventListener('storage', f) }, [])
  const toast = useCallback((text: string, big?: boolean) => { const id = Math.random(); setToasts(t => [...t.filter(x => !(big && x.big)).slice(-1), { id, text, big }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), big ? 4200 : 2800) }, [])
  const map = useMemo(() => new Map(data?.products.map(p => [p.slug, p])), [data])
  const lines = useMemo(() => raw.flatMap(l => { const product = map.get(l.slug); if (!product || !buyable(product)) return []; return [{ product, qty: product.stock == null ? l.qty : Math.min(l.qty, product.stock) }] }), [raw, map])
  const sum = useMemo(() => totals(lines), [lines])
  const prev = useRef<number | null>(null)
  useEffect(() => {
    if (!data) return
    const t = tierFor(sum.units)
    if (prev.current !== null && t > prev.current) toast(t === 3 ? '¡Desbloqueaste el máximo descuento mayorista!' : '¡Desbloqueaste el precio mayorista!', true)
    else if (prev.current !== null && t < prev.current && sum.units) toast(`Tu pedido volvió a la tarifa ${tierName(t).toLowerCase()}.`)
    prev.current = t
  }, [sum.units, data, toast])
  if (failed) return <div className="boot"><p>No pudimos cargar la tienda. Revisá tu conexión.</p><button className="btn" onClick={() => location.reload()}>Reintentar</button></div>
  if (!data) return <div className="boot" aria-busy="true"><i className="spin" /></div>
  const setQty = (slug: string, qty: number) => {
    const p = map.get(slug); let q = Math.max(0, Math.min(999, Math.floor(qty) || 0))
    if (p?.stock != null && q > p.stock) { q = p.stock; toast(`Solo quedan ${p.stock} de ${p.name}.`) }
    setRaw(r => !q ? r.filter(l => l.slug !== slug) : r.some(l => l.slug === slug) ? r.map(l => l.slug === slug ? { ...l, qty: q } : l) : [...r, { slug, qty: q }])
  }
  const qtyOf = (slug: string) => lines.find(l => l.product.slug === slug)?.qty ?? 0
  return <Ctx.Provider value={{ ...data, reload, lines, sum, qtyOf, setQty, clear: () => setRaw([]), cartOpen, setCartOpen, toasts, toast,
    add(p, qty = 1, from) { if (!buyable(p)) return; setQty(p.slug, qtyOf(p.slug) + qty); if (from) fly(from) } }}>{children}</Ctx.Provider>
}
/** La estrella del logo viaja en arco desde el botón hasta el carrito. */
function fly(from: Element) {
  const to = document.querySelector('[data-cart]'); if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, dx = b.x + b.width / 2 - x0, dy = b.y + b.height / 2 - y0
  const el = document.createElement('i'); el.className = 'fly'; el.innerHTML = '<svg viewBox="0 0 64 64"><path d="M32 2Q34 30 62 32Q34 34 32 62Q30 34 2 32Q30 30 32 2Z"/></svg>'; el.style.left = x0 + 'px'; el.style.top = y0 + 'px'; document.body.append(el)
  const up = Math.min(dy, 0) - 90, f = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { transform: `translate(${dx * t}px, ${2 * t * (1 - t) * up + t * t * dy}px) scale(${1.3 - t * .7}) rotate(${t * 180}deg)`, opacity: t > .9 ? .3 : 1 } })
  el.animate(f, { duration: 720, easing: 'cubic-bezier(.4,.1,.5,1)' }).onfinish = () => { el.remove(); to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 260) }
}
