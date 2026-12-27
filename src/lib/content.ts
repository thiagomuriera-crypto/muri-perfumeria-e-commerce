// Reglas del contenido editable: qué se puede guardar y qué se muestra. Nada sin confirmar llega a la tienda.
import type { Content } from './types.ts'
export const ZONE = 'Remedios de Escalada, Lanús, Buenos Aires'
/** El mapa muestra solo la zona: si alguien carga una dirección con altura, se usa la localidad. */
export const zone = (q: string) => !q.trim() || /\d/.test(q) ? ZONE : q.trim()
/** Un destinatario válido de WhatsApp tiene entre 10 y 15 dígitos, con código de país. */
export const waOk = (phone: string) => { const n = phone.replace(/\D/g, '').length; return n >= 10 && n <= 15 }
const link = (u: string | undefined, name: string) => u?.trim() && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(u.trim()) ? `${name}: usá un enlace completo que empiece con https://` : ''
const PRIVATE = /[^\s@]+@[^\s@]+\.[a-z]|\d[\d\s().-]{6,}\d/i
export function contentError<K extends keyof Content>(key: K, value: Content[K]): string {
  if (key === 'settings') {
    const s = value as Content['settings']
    if (s.whatsapp.trim() && !waOk(s.whatsapp)) return 'WhatsApp: escribí el número completo con código de país, por ejemplo 54911 y el número.'
    if (/\d/.test(s.map_query)) return 'Zona del mapa: poné solo la localidad, sin calle ni altura.'
    if (/\b(calle|av|avenida|pasaje)\b\.?[^\d]*\d/i.test(s.pickup_text)) return 'Retiro presencial: no publiques la dirección exacta; se pasa por WhatsApp.'
    if ((s.ml_sales.trim() || s.ml_reputation.trim()) && !s.ml_confirmed) return 'Mercado Libre: marcá que revisaste las ventas y la reputación en tu perfil, o dejalas vacías.'
    return link(s.instagram_url, 'Instagram') || link(s.mercadolibre_url, 'Mercado Libre')
  }
  if (key === 'testimonials') for (const t of value as Content['testimonials']) {
    const who = t.name.trim() || 'Testimonio sin nombre'
    if (!t.ok) return `${who}: confirmá que tenés permiso para publicarlo o quitalo de la lista.`
    if (!t.text.trim() && !t.image) return `${who}: falta el texto o la captura.`
    if (PRIVATE.test(`${t.name} ${t.text} ${t.source}`)) return `${who}: sacá teléfonos y correos antes de publicarlo.`
  }
  if (key === 'home') {
    const h = value as Content['home']
    for (const m of h.media ?? []) { if (!m.image) return 'Negocio, videos y despachos: cada elemento necesita una imagen.'; const e = link(m.url, m.label || 'Video'); if (e) return e }
    for (const m of h.instagram_images) { const e = link(m.url, m.label || 'Instagram'); if (e) return e }
  }
  return ''
}
