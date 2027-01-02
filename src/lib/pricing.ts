// Misma regla que la función create_order de la base. Acá solo sirve para mostrar; el servidor siempre recalcula.
import type { Product, Tier } from './types.ts'
/** Los precios se guardan en pesos con hasta dos decimales. Las cuentas se hacen siempre en centavos enteros, así no se pierde ni sobra ninguno. */
export const cents = (n: number) => Math.round(Number((n * 100).toFixed(3)))
/** Al centavo más cercano; medio centavo sube, igual que round() en la base. */
export const toCent = (n: number) => cents(n) / 100
const TIERS = [{ tier: 1, name: 'Minorista', range: '1 a 2' }, { tier: 2, name: 'Mayorista', range: '3 a 5' }, { tier: 3, name: 'Mayorista avanzado', range: '6 o más' }] as const
/** Escalones que se muestran. El tercero está preparado pero apagado: sin él, el mayorista vale desde 3 sin tope. */
export const tiers = (adv = false): readonly { tier: Tier; name: string; range: string }[] => adv ? TIERS : [TIERS[0], { ...TIERS[1], range: 'Desde 3' }]
/** `adv`: la tarifa desde 6 está activada en el panel y cargada en algún perfume publicado. */
export const tierFor = (units: number, adv = false): Tier => units >= 6 && adv ? 3 : units >= 3 ? 2 : 1
export const hasAdvanced = (on: boolean | undefined, l: Pick<Product, 'active' | 'price_advanced'>[]) => on === true && l.some(p => p.active && p.price_advanced != null)
export const tierName = (t: Tier) => TIERS[t - 1].name
type Prices = Pick<Product, 'price_retail' | 'price_wholesale' | 'price_advanced' | 'offer_price'>
export function unitPrice(p: Prices, t: Tier): number | null {
  if (p.price_retail == null) return null
  const base = t === 3 ? p.price_advanced ?? p.price_wholesale ?? p.price_retail : t === 2 ? p.price_wholesale ?? p.price_retail : p.price_retail
  return p.offer_price == null ? base : Math.min(base, p.offer_price)
}
export function totals(lines: { product: Prices; qty: number }[], adv = false) {
  const units = lines.reduce((s, l) => s + l.qty, 0), tier = tierFor(units, adv)
  const retail = lines.reduce((s, l) => s + cents(l.product.price_retail ?? 0) * l.qty, 0)
  const total = lines.reduce((s, l) => s + cents(unitPrice(l.product, tier) ?? 0) * l.qty, 0)
  return { units, tier, retail: retail / 100, total: total / 100, savings: (retail - total) / 100 }
}
export function nextStep(units: number, adv = false): string {
  if (!adv && units >= 3) return 'Se aplica a todo el pedido.'
  if (units >= 6) return '¡Tenés el máximo descuento mayorista!'
  if (units === 5) return 'Estás a un perfume de conseguir nuestro mejor precio.'
  if (units >= 3) return `Sumá ${6 - units} perfumes más y accedé a nuestro mejor precio.`
  if (units === 2) return 'Sumá 1 perfume más y accedé al precio mayorista.'
  return `Sumá ${3 - units} perfumes${units ? ' más' : ''} y accedé al precio mayorista.`
}
