// Datos mínimos para coordinar un pedido. La función create_order de la base exige lo mismo.
import { tierName } from './pricing.ts'
import type { Delivery, OrderInfo, OrderResult } from './types.ts'
import { money, plural } from './util.ts'
export const DELIVERY: { k: Delivery; name: string; place?: string; hint: string; next: string }[] = [
  { k: 'retiro', name: 'Retiro', hint: 'En nuestro depósito de Remedios de Escalada, Zona Sur. El día, el horario y la dirección exacta los coordinamos por WhatsApp.', next: ', el día y el horario del retiro' },
  { k: 'moto', name: 'Motomensajería', place: 'Barrio o localidad', hint: 'La cotizamos en el momento, según tu zona y la disponibilidad.', next: ' y te cotizamos la motomensajería' },
  { k: 'envio', name: 'Envío nacional', place: 'Localidad', hint: 'A cotizar según los perfumes, tu localidad y el transportista.', next: ' y te cotizamos el envío' }
]
// La base tiene la misma lista.
export const PROVINCES = ['Ciudad Autónoma de Buenos Aires', 'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán']
export const SHIP_TO: Record<string, string> = { domicilio: 'a domicilio', sucursal: 'a sucursal' }
/** Destino en una línea, para el mensaje y el panel. */
export const placeText = (o: { place?: string | null; province?: string | null; zip?: string | null; ship_to?: string | null }) => [o.place, o.province, o.zip && `CP ${o.zip}`, o.ship_to && `prefiere ${SHIP_TO[o.ship_to] ?? o.ship_to}`].filter(Boolean).join(', ')
// Los caracteres invisibles o que invierten el texto podrían disfrazar el mensaje: se quitan, igual que en la base.
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/[\u0001-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim().slice(0, 80)
export const cleanInfo = (i: OrderInfo): OrderInfo => { const away = i.delivery === 'moto' || i.delivery === 'envio', far = i.delivery === 'envio'; return { name: tidy(i.name), delivery: i.delivery, place: away ? tidy(i.place) : '', province: away ? i.province : '', zip: far ? tidy(i.zip).replace(/\s/g, '').toUpperCase() : '', ship_to: far ? i.ship_to : '' } }
export type InfoErrors = Partial<Record<keyof OrderInfo, string>>
export function infoErrors(raw: OrderInfo): InfoErrors {
  const i = cleanInfo(raw), d = DELIVERY.find(x => x.k === i.delivery), e: InfoErrors = {}
  if (i.name.length < 2) e.name = 'Escribí tu nombre.'
  if (!d) e.delivery = 'Elegí cómo lo querés recibir.'
  else if (d.place) {
    if (!PROVINCES.includes(i.province)) e.province = 'Elegí tu provincia.'
    if (i.place.length < 3) e.place = `Escribí tu ${d.place.toLowerCase()}.`
    if (d.k === 'envio' && !/^([A-Z]\d{4}[A-Z]{3}|\d{4})$/.test(i.zip)) e.zip = 'Escribí tu código postal, por ejemplo 2000.'
  }
  return e
}
export function orderMessage(o: OrderResult, raw: OrderInfo, test = false) {
  const i = cleanInfo(raw), how = { retiro: 'retiro coordinado en Remedios de Escalada', moto: `motomensajería a cotizar, ${placeText(i)}`, envio: `envío nacional a cotizar, ${placeText(i)}`, '': 'a coordinar' }[i.delivery], pending = o.units >= 6 && o.tier < 3
  return [...(test ? ['MENSAJE DE PRUEBA: no es un pedido real.', ''] : []), `Hola, MURI. Soy ${i.name}. Quiero hacer este pedido:`, '',
    ...o.items.flatMap((x, n) => [`${n + 1}. ${x.title}`, `${x.qty} x ${money(x.unit_price)} = ${money(x.unit_price * x.qty)}`, '']),
    `Cantidad: ${plural(o.units)}`, `Tarifa: ${tierName(o.tier).toLowerCase()}`, ...(o.savings > 0 ? [`Subtotal a precio minorista: ${money(o.total + o.savings)}`, `Ahorro: ${money(o.savings)}`] : []), `Total de los perfumes: ${money(o.total)}`, ...(pending ? ['Precio desde 6 unidades: a confirmar'] : []), ...(i.delivery === 'retiro' ? [] : ['Envío: no incluido']), '',
    `Entrega: ${how}`, `Pedido N.º ${o.number}`, '', 'Queda sujeto a que me confirmen la disponibilidad, el pago y la entrega.'].join('\n')
}
