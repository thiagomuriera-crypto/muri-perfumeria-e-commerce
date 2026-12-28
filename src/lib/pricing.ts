// Misma regla que la función create_order de la base. Acá solo sirve para mostrar; el servidor siempre recalcula.
import type { Product, Tier } from './types.ts'
export const TIERS = [{ tier: 1, min: 1, name: 'Minorista', range: '1 a 2 perfumes' }, { tier: 2, min: 3, name: 'Mayorista', range: '3 a 5 perfumes' }, { tier: 3, min: 6, name: 'Mayorista avanzado', range: '6 o más' }] as const
/** `adv`: hay tarifa desde 6 cargada en el catálogo. Sin ella, desde 3 unidades rige el mayorista y la web avisa que está a confirmar. */
export const tierFor = (units: number, adv = true): Tier => units >= 6 && adv ? 3 : units >= 3 ? 2 : 1
export const hasAdvanced = (l: Pick<Product, 'active' | 'price_advanced'>[]) => l.some(p => p.active && p.price_advanced != null)
export const tierName = (t: Tier) => TIERS[t - 1].name
type Prices = Pick<Product, 'price_retail' | 'price_wholesale' | 'price_advanced' | 'offer_price'>
export function unitPrice(p: Prices, t: Tier): number | null {
  if (p.price_retail == null) return null
  const base = t === 3 ? p.price_advanced ?? p.price_wholesale ?? p.price_retail : t === 2 ? p.price_wholesale ?? p.price_retail : p.price_retail
  return p.offer_price == null ? base : Math.min(base, p.offer_price)
}
export function totals(lines: { product: Prices; qty: number }[], adv = true) {
  const units = lines.reduce((s, l) => s + l.qty, 0), tier = tierFor(units, adv)
  const retail = lines.reduce((s, l) => s + (l.product.price_retail ?? 0) * l.qty, 0)
  const total = lines.reduce((s, l) => s + (unitPrice(l.product, tier) ?? 0) * l.qty, 0)
  return { units, tier, retail, total, savings: retail - total }
}
export function nextStep(units: number, adv = true): string {
  if (!adv && units >= 6) return 'El precio desde 6 está a confirmar: mientras tanto se aplica el mayorista.'
  if (!adv && units >= 3) return 'Si vas a llevar 6 o más, consultanos.'
  if (units >= 6) return '¡Tenés el máximo descuento mayorista!'
  if (units === 5) return 'Estás a un perfume de conseguir nuestro mejor precio.'
  if (units >= 3) return `Sumá ${6 - units} perfumes más y accedé a nuestro mejor precio.`
  if (units === 2) return 'Sumá 1 perfume más y accedé al precio mayorista.'
  return `Sumá ${3 - units} perfumes${units ? ' más' : ''} y accedé al precio mayorista.`
}
