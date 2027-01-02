export type Tier = 1 | 2 | 3
export interface Product {
  id?: string; slug: string; import_key: string; brand: string; name: string; category: string
  gender: string | null; family: string | null; concentration: string | null; ml: number | null; description: string | null
  notes_top: string[]; notes_heart: string[]; notes_base: string[]; intensity: string | null; longevity: string | null; occasions: string[]
  price_retail: number | null; price_wholesale: number | null; price_advanced: number | null; offer_price: number | null; /** El dueño confirmó que la oferta es real y está vigente. */ offer_ok?: boolean
  stock: number | null; active: boolean; featured: boolean; is_new: boolean; bestseller: boolean; images: string[]; /** Las imágenes cargadas son de este perfume y hay permiso para usarlas. Sin confirmar, la tienda no las muestra. */ photo_real?: boolean; /** Imagen hecha o retocada con IA: la tienda avisa que es ilustrativa y que el envase puede variar. */ photo_ai?: boolean; /** Descripción de la foto para lectores de pantalla; vacía = marca y nombre. */ photo_alt?: string | null; created_at?: string
}
export interface Category { slug: string; name: string; position: number }
export interface Button { label: string; to: string }
export interface Banner { title: string; text: string; image: string; image_mobile: string; dark: boolean; buttons: Button[]; /** Dato extra bajo el texto: la escala mayorista o los últimos ingresos del catálogo. */ extra?: 'escala' | 'nuevos'; /** Otras imágenes para el mismo banner: se muestra una distinta en cada visita. */ more?: { image: string; image_mobile: string; ai?: boolean }[]; /** Hecha o retocada con IA: lleva el aviso de imagen ilustrativa. */ ai?: boolean }
export interface Content {
  settings: { whatsapp: string; instagram_url: string; mercadolibre_url: string; ml_sales: string; ml_reputation: string; /** El dueño revisó ventas y reputación en su perfil. */ ml_confirmed?: boolean; bar: string[]; shipping_text: string; sameday_text: string; /** Transportista nacional: se nombra solo si aceptó perfumes con alcohol. */ carrier?: string; carrier_ok?: boolean; pickup_text: string; map_query: string; /** Activa la tarifa desde 6 unidades. Apagada, desde 3 rige siempre el mayorista. */ advanced_on?: boolean }
  banners: Banner[]
  faqs: { q: string; a: string }[]
  testimonials: { name: string; text: string; image: string; source: string; /** Hay permiso del cliente para publicarlo. */ ok?: boolean }[]
  stats: { value: string; label: string }[]
  home: { wholesale_title: string; wholesale_text: string; advice_title: string; advice_text: string; about_title: string; about_text: string; founder_photo: string; business_photo: string; instagram_title: string; instagram_text: string; instagram_images: { image: string; label: string; url?: string }[]; about_points?: string[]; /** Depósito, despachos y videos (la imagen es la portada del video). */ media?: { image: string; label: string; url?: string }[]; /** Orden de los recién llegados (slugs). */ new_order?: string[]; /** Imágenes de las categorías. Con varias de la misma, se ve una distinta en cada visita. */ cat_images?: { slug: string; image: string; ai?: boolean }[] }
}
export type OrderStatus = 'pendiente' | 'confirmado' | 'cancelado'
export interface OrderItem { title: string; qty: number; unit_price: number; retail_price?: number; slug?: string; /** Unidades descontadas del stock al confirmar (solo en la demostración). */ taken?: number }
export interface Order { id: string; number: number; status: OrderStatus; customer_name: string | null; delivery: string; place?: string | null; province?: string | null; zip?: string | null; ship_to?: string | null; tier: Tier; units: number; retail_total: number; total: number; savings: number; created_at: string; confirmed_at: string | null; items: OrderItem[]; /** Cambios de estado, del más viejo al más nuevo. */ events?: { from: OrderStatus; to: OrderStatus; at: string }[] }
export interface OrderQuery { status?: OrderStatus; q?: string; before?: number; limit?: number }
export interface OrderStats { all: number; pending: number; confirmed: number; sold: number }
export interface OrderResult { number: number; tier: Tier; units: number; total: number; savings: number; items: OrderItem[] }
export type Delivery = 'retiro' | 'moto' | 'envio'
export type ShipTo = 'domicilio' | 'sucursal'
/** `place`: barrio o localidad. Nunca la dirección: se coordina después por WhatsApp. */
export interface OrderInfo { name: string; delivery: Delivery | ''; place: string; province: string; zip: string; ship_to: ShipTo | '' }
/** `seen`: precios que vio el cliente, para avisarle si cambian. */
export interface Line { slug: string; qty: number; seen?: string }
