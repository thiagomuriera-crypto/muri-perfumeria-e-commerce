// Reglas del contenido editable: qué se puede guardar y qué se muestra. Nada sin confirmar llega a la tienda.
import { imageOk } from './products.ts'
import type { Content } from './types.ts'
export const ZONE = 'Remedios de Escalada, Lanús, Buenos Aires'
/** El mapa muestra solo la zona: si alguien carga una dirección con altura, se usa la localidad. */
export const zone = (q: string) => !q.trim() || /\d/.test(q) ? ZONE : q.trim()
/** Celular argentino en formato de WhatsApp: 54, 9, área y número sin 0 ni 15. Son 13 dígitos; la base exige lo mismo. */
export const waOk = (phone: string) => /^549[1-9]\d{9}$/.test(phone.replace(/\D/g, ''))
const link = (u: string | undefined, name: string) => u?.trim() && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(u.trim()) ? `${name}: usá un enlace completo que empiece con https://` : ''
const PRIVATE = /[^\s@]+@[^\s@]+\.[a-z]|\d[\d\s().-]{6,}\d/i
export function contentError<K extends keyof Content>(key: K, value: Content[K]): string {
  if (key === 'settings') {
    const s = value as Content['settings']
    if (s.whatsapp.trim() && !waOk(s.whatsapp)) return 'WhatsApp: escribí 54 9, el área sin 0 y el número sin 15. Son 13 dígitos en total.'
    if (/\d/.test(s.map_query)) return 'Zona del mapa: poné solo la localidad, sin calle ni altura.'
    if (/\b(calle|av|avenida|pasaje)\b\.?[^\d]*\d/i.test(s.pickup_text)) return 'Retiro presencial: no publiques la dirección exacta; se pasa por WhatsApp.'
    if ((s.carrier ?? '').length > 60) return 'Transportista: usá un nombre más corto.'
    if (s.carrier?.trim() && !s.carrier_ok) return 'Transportista: marcá que te confirmó que acepta perfumes con alcohol, o dejalo vacío.'
    if ((s.ml_sales.trim() || s.ml_reputation.trim()) && !s.ml_confirmed) return 'Mercado Libre: marcá que revisaste las ventas y la reputación en tu perfil, o dejalas vacías.'
    return link(s.instagram_url, 'Instagram') || link(s.mercadolibre_url, 'Mercado Libre')
  }
  if (key === 'testimonials') for (const t of value as Content['testimonials']) {
    const who = t.name.trim() || 'Testimonio sin nombre'
    if (!t.ok) return `${who}: confirmá que tenés permiso para publicarlo o quitalo de la lista.`
    if (!t.text.trim() && !t.image) return `${who}: falta el texto o la captura.`
    if (PRIVATE.test(`${t.name} ${t.text} ${t.source}`)) return `${who}: sacá teléfonos y correos antes de publicarlo.`
  }
  if (key === 'banners') for (const b of value as Content['banners']) {
    if (!b.title.trim() || !b.image) return 'Banners: cada uno necesita título e imagen.'
    if (b.more?.some(m => !m.image)) return `${b.title}: a una de las imágenes para rotar le falta la imagen. Cargala o eliminala.`
    if (b.buttons.some(x => !x.label.trim() || !/^\/([^/\\]|$)/.test(x.to))) return `${b.title}: el botón necesita texto y un enlace interno que empiece con /, por ejemplo /catalogo.`
  }
  if (key === 'faqs' && (value as Content['faqs']).some(f => !f.q.trim() || !f.a.trim())) return 'Preguntas: cada una necesita pregunta y respuesta.'
  if (key === 'stats' && (value as Content['stats']).some(f => !f.value.trim() || !f.label.trim())) return 'Estadísticas: cada una necesita el dato y qué mide.'
  const pics: string[] = []; JSON.stringify(value, (k, v) => { if (/^image|_photo$/.test(k) && typeof v === 'string' && v) pics.push(v); return v }); if (!pics.every(imageOk)) return 'Hay una imagen que no se subió desde el panel.'
  if (key === 'home') {
    const h = value as Content['home']
    if (h.cat_images?.some(m => !m.slug || !m.image)) return 'Imágenes de las categorías: cada una necesita la categoría y la imagen.'
    for (const m of h.media ?? []) { if (!m.image) return 'Negocio, videos y despachos: cada elemento necesita una imagen.'; const e = link(m.url, m.label || 'Video'); if (e) return e }
    for (const m of h.instagram_images) { const e = link(m.url, m.label || 'Instagram'); if (e) return e }
  }
  return ''
}
