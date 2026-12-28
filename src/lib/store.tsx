import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from './api.ts'
import { hasAdvanced, tierName, totals } from './pricing.ts'
import type { Category, Content, Line, Product } from './types.ts'
import { buyable, title } from './util.ts'

interface Toast { id: number; text: string; big?: boolean }
interface Store {
  products: Product[]; categories: Category[]; content: Content; reload: () => Promise<Product[]>; /** Vuelve a leer precios y stock; si no hay conexión, sigue con lo que hay. */ refresh: () => Promise<void>
  /** Cambios que afectaron el pedido (stock, precio, publicación). */ notices: string[]; dismiss: () => void
  lines: { product: Product; qty: number }[]; sum: ReturnType<typeof totals>; /** La tarifa desde 6 está activada y cargada. */ adv: boolean; qtyOf: (slug: string) => number
  setQty: (slug: string, qty: number) => void; add: (p: Product, qty?: number, from?: Element | null) => void; clear: () => void
  /** Mensaje que se abriría en WhatsApp: la demostración lo muestra en lugar de abrirlo. */ draft: string | null; setDraft: (t: string | null) => void
  cartOpen: boolean; setCartOpen: (v: boolean) => void; toasts: Toast[]; toast: (t: string, big?: boolean) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)
const KEY = 'muri-carrito-1', NEWS = 'muri-avisos-1', MAX_LINES = 60 // el mismo límite que create_order
const seen = (p: Product) => [p.price_retail, p.price_wholesale, p.price_advanced, p.offer_price].join()
const read = (): Line[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter(l => typeof l?.slug === 'string' && Number.isInteger(l.qty) && l.qty > 0 && l.qty < 1000) : [] } catch { return [] } }

// La tienda aparece con su tipografía, así nada se corre después. Se pide junto con los datos y espera un segundo como mucho. Si no llega, toda la visita usa la letra de espera: cambiarla después correría el contenido. La próxima visita ya la tiene guardada.
const font = typeof document === 'undefined' || !document.fonts ? null : Promise.race([Promise.all(['400', '800'].map(w => document.fonts.load(`${w} 16px "Manrope Variable"`))).then(l => l.every(f => f.length)), new Promise<boolean>(r => setTimeout(() => r(false), 1000))]).catch(() => false).then(ready => { if (!ready) document.documentElement.classList.add('espera') })
const readNews = (): string[] => { try { const v = JSON.parse(localStorage.getItem(NEWS) ?? '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 60) : [] } catch { return [] } }

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ products: Product[]; categories: Category[]; content: Content } | null>(null), [failed, setFailed] = useState(false)
  const [raw, setRaw] = useState<Line[]>(read), [cartOpen, setCartOpen] = useState(false), [toasts, setToasts] = useState<Toast[]>([])
  const [notices, setNotices] = useState<string[]>(readNews), cart = useRef(raw), old = useRef<Product[]>([]); cart.current = raw
  const reload = useCallback(async () => {
    const [d] = await Promise.all([api().then(a => a.load()), font]), news: string[] = [], next: Line[] = []
    for (const l of cart.current) {
      const p = d.products.find(x => x.slug === l.slug), before = old.current.find(x => x.slug === l.slug), t = p ? title(p) : before ? title(before) : 'Un perfume'
      if (!p || !p.active) news.push(`${t} ya no está publicado. Lo quitamos.`)
      else if (p.price_retail == null) news.push(`${t} quedó sin precio publicado. Lo quitamos.`)
      else if (p.stock === 0) news.push(`${t} se quedó sin stock. Lo quitamos.`)
      else {
        const qty = p.stock == null ? l.qty : Math.min(l.qty, p.stock)
        if (qty < l.qty) news.push(`${t}: ${qty === 1 ? 'queda 1 unidad' : `quedan ${qty} unidades`}. Ajustamos la cantidad.`)
        if (l.seen && l.seen !== seen(p)) news.push(`${t} cambió de precio. Ya está actualizado.`)
        next.push({ slug: l.slug, qty, seen: seen(p) })
      }
    }
    old.current = d.products; setData(d)
    if (JSON.stringify(next) !== JSON.stringify(cart.current)) setRaw(next)
    if (news.length) setNotices(x => [...new Set([...x, ...news])])
    return d.products
  }, [])
  const refresh = useCallback(() => reload().then(() => { }, () => { }), [reload])
  useEffect(() => { reload().catch(() => setFailed(true)) }, [reload])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(raw)) } catch { /* sin almacenamiento */ } }, [raw])
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === KEY) setRaw(read()); if (e.key === NEWS) setNotices(readNews()) }; addEventListener('storage', f); return () => removeEventListener('storage', f) }, [])
  // Con dos pestañas abiertas, el aviso llega a las dos aunque el ajuste lo haga una.
  useEffect(() => { try { localStorage.setItem(NEWS, JSON.stringify(notices)) } catch { /* sin almacenamiento */ } }, [notices])
  // Al volver a la pestaña, precios y stock se actualizan (como mucho cada 30 segundos).
  useEffect(() => { let last = Date.now(); const f = () => { if (!document.hidden && Date.now() - last > 30000) { last = Date.now(); refresh() } }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [refresh])
  const toast = useCallback((text: string, big?: boolean) => { const id = Math.random(); setToasts(t => [...t.filter(x => !(big && x.big)).slice(-1), { id, text, big }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), big ? 4200 : 2800) }, [])
  const map = useMemo(() => new Map(data?.products.map(p => [p.slug, p])), [data])
  const lines = useMemo(() => raw.flatMap(l => { const product = map.get(l.slug); if (!product || !buyable(product)) return []; return [{ product, qty: product.stock == null ? l.qty : Math.min(l.qty, product.stock) }] }), [raw, map])
  const adv = !!data && hasAdvanced(data.content.settings.advanced_on, data.products), sum = useMemo(() => totals(lines, adv), [lines, adv])
  const [draft, setDraft] = useState<string | null>(null)
  const prev = useRef<number | null>(null)
  useEffect(() => {
    if (!data) return
    const t = sum.tier
    if (prev.current !== null && t > prev.current) toast(t === 3 ? '¡Desbloqueaste el máximo descuento mayorista!' : '¡Desbloqueaste el precio mayorista!', true)
    else if (prev.current !== null && t < prev.current && sum.units) toast(`Tu pedido volvió a la tarifa ${tierName(t).toLowerCase()}.`)
    prev.current = t
  }, [sum.units, data, toast])
  if (failed) return <div className="boot"><p>No pudimos cargar la tienda. Revisá tu conexión.</p><button className="btn" onClick={() => location.reload()}>Reintentar</button></div>
  if (!data) return <div className="boot" aria-busy="true"><i className="spin" /></div>
  const setQty = (slug: string, qty: number) => {
    const p = map.get(slug); let q = Math.max(0, Math.min(999, Math.floor(qty) || 0))
    if (p?.stock != null && q > p.stock) { q = p.stock; toast(`Solo quedan ${p.stock} de ${p.name}.`) }
    if (q && !raw.some(l => l.slug === slug) && raw.length >= MAX_LINES) return toast(`Un pedido admite hasta ${MAX_LINES} perfumes distintos.`)
    setRaw(r => !q ? r.filter(l => l.slug !== slug) : r.some(l => l.slug === slug) ? r.map(l => l.slug === slug ? { ...l, qty: q } : l) : [...r, { slug, qty: q, seen: p && seen(p) }])
  }
  const qtyOf = (slug: string) => lines.find(l => l.product.slug === slug)?.qty ?? 0
  return <Ctx.Provider value={{ ...data, reload, refresh, notices, dismiss: () => setNotices([]), lines, sum, adv, draft, setDraft, qtyOf, setQty, clear: () => { setRaw([]); setNotices([]) }, cartOpen, setCartOpen, toasts, toast,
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
