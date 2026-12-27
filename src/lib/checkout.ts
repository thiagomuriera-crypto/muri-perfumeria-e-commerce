// Datos mínimos para coordinar un pedido. La función create_order de la base exige lo mismo.
import { tierName } from './pricing.ts'
import type { Delivery, OrderInfo, OrderResult } from './types.ts'
import { money, plural } from './util.ts'
export const DELIVERY: { k: Delivery; name: string; place?: string; hint: string; next: string }[] = [
  { k: 'retiro', name: 'Retiro', hint: 'En Remedios de Escalada, Zona Sur. La dirección exacta te la pasamos por WhatsApp.', next: ', el día y el horario del retiro' },
  { k: 'envio', name: 'Envío', place: 'Localidad y provincia', hint: 'A todo el país. La dirección completa la pedimos después, por WhatsApp.', next: ', el transporte y el costo del envío' },
  { k: 'dia', name: 'En el día', place: 'Barrio o localidad', hint: 'Solo si te confirmamos cobertura en tu zona.', next: ', la cobertura en tu zona y el costo de la entrega' }
]
// Los caracteres invisibles o que invierten el texto podrían disfrazar el mensaje: se quitan, igual que en la base.
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/[\u0001-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim().slice(0, 80)
export const cleanInfo = (i: OrderInfo): OrderInfo => ({ name: tidy(i.name), delivery: i.delivery, place: DELIVERY.find(d => d.k === i.delivery)?.place ? tidy(i.place) : '' })
export type InfoErrors = Partial<Record<keyof OrderInfo, string>>
export function infoErrors(raw: OrderInfo): InfoErrors {
  const i = cleanInfo(raw), d = DELIVERY.find(x => x.k === i.delivery), e: InfoErrors = {}
  if (i.name.length < 2) e.name = 'Escribí tu nombre.'
  if (!d) e.delivery = 'Elegí cómo lo querés recibir.'
  else if (d.place && i.place.length < 3) e.place = `Escribí tu ${d.place.toLowerCase()}.`
  return e
}
export function orderMessage(o: OrderResult, raw: OrderInfo, test = false) {
  const i = cleanInfo(raw), how = { retiro: 'retiro coordinado en Remedios de Escalada', envio: `envío a ${i.place}`, dia: `en el día en ${i.place}, si tienen cobertura`, '': 'a coordinar' }[i.delivery]
  return [...(test ? ['MENSAJE DE PRUEBA: no es un pedido real.', ''] : []), `Hola, MURI. Soy ${i.name}. Quiero hacer este pedido:`, '',
    ...o.items.flatMap((x, n) => [`${n + 1}. ${x.title}`, `${x.qty} x ${money(x.unit_price)} = ${money(x.unit_price * x.qty)}`, '']),
    `Cantidad: ${plural(o.units)}`, `Tarifa: ${tierName(o.tier).toLowerCase()}`, ...(o.savings > 0 ? [`Subtotal a precio minorista: ${money(o.total + o.savings)}`, `Ahorro: ${money(o.savings)}`] : []), `Total de los perfumes: ${money(o.total)}`, '',
    `Entrega: ${how}`, `Pedido N.º ${o.number}`, '', 'Queda sujeto a que me confirmen el stock, el pago y la entrega.'].join('\n')
}
