// Contenido inicial. Los datos que MURI todavía no pasó quedan vacíos a propósito: nada se inventa.
import type { Content } from '../lib/types.ts'
export const CONTENT: Content = {
  settings: { whatsapp: '', instagram_url: '', mercadolibre_url: '', ml_sales: '', ml_reputation: '', ml_confirmed: false, bar: ['Precio mayorista desde 3 perfumes combinados', 'Envíos en el día y al interior', 'Perfumes originales'],
    carrier: '', carrier_ok: false, shipping_text: 'Enviamos por Correo Argentino. El costo depende de tu localidad y te lo pasamos por WhatsApp; no está incluido en el precio.', sameday_text: 'Te lo llevamos por motomensajería. Decinos tu barrio o localidad y te pasamos el costo por WhatsApp.', pickup_text: 'Retirás en nuestro depósito. El día, el horario y la dirección exacta los coordinamos por WhatsApp.', map_query: 'Remedios de Escalada, Lanús, Buenos Aires', advanced_on: false },
  banners: [
    { title: 'Tu próxima fragancia está acá.', text: 'Perfumes árabes y de diseñador originales. Comprá por unidad o accedé a mejores precios desde 3 perfumes.', image: 'img/hero-1.webp', image_mobile: 'img/hero-1-m.webp', dark: true, buttons: [{ label: 'Ver perfumes', to: '/catalogo' }, { label: 'Comprá por mayor', to: '/#mayorista' }] },
    { title: 'Cuantos más perfumes llevás, menos pagás.', text: 'Combiná libremente modelos y marcas. Con 3 perfumes, todo tu pedido pasa a precio mayorista.', image: 'img/hero-2.webp', image_mobile: 'img/hero-2-m.webp', dark: false, extra: 'escala', buttons: [{ label: 'Armá tu pedido', to: '/catalogo' }] },
    { title: 'Recién llegados a MURI.', text: 'Descubrí los nuevos ingresos y sumá una fragancia distinta a tu colección.', image: 'img/hero-3.webp', image_mobile: 'img/hero-3-m.webp', dark: false, extra: 'nuevos', buttons: [{ label: 'Ver nuevos ingresos', to: '/catalogo?ver=nuevos' }] }],
  faqs: [
    { q: '¿Los perfumes son originales?', a: 'Sí, son 100% originales y te llegan sellados, con su código de barras. Varias marcas suman un código QR para verificarlos en su sitio oficial. En la sección "100% originales" te mostramos qué mirar en cada marca.' },
    { q: '¿Cómo accedo al precio mayorista?', a: 'Se aplica solo, según el total de perfumes del pedido: 1 o 2 van a precio minorista; desde 3, todo el pedido va a mayorista, lleves 3 o 30. No hace falta ser revendedor.' },
    { q: '¿Puedo mezclar marcas y modelos?', a: 'Sí. Dos perfumes de una marca y uno de otra suman 3, y los tres pasan a precio mayorista.' },
    { q: '¿Cómo hago el pedido?', a: 'Sumás los perfumes al carrito y tocás "Finalizar pedido por WhatsApp". Se arma un mensaje con el detalle y el total para que nos lo envíes. El pedido queda confirmado cuando te respondemos y coordinamos el pago.' },
    { q: '¿Cómo pago?', a: 'Aceptamos transferencia, efectivo, Mercado Pago y tarjetas, con un link de pago de Mercado Pago. En la página no se cobra nada: el pago se coordina por WhatsApp.' },
    { q: '¿Hacen envíos? ¿Cuánto cuestan?', a: 'Sí. Hacemos envíos en el día por motomensajería y enviamos al interior por Correo Argentino. El costo depende de tu zona o localidad, no está incluido en el total y te lo pasamos por WhatsApp.' },
    { q: '¿Puedo retirar en persona?', a: 'Sí, en nuestro depósito de Remedios de Escalada, Zona Sur. El día, el horario y la dirección exacta se coordinan por WhatsApp.' }],
  testimonials: [],
  stats: [{ value: '+2 años', label: 'vendiendo perfumes originales' }],
  home: { wholesale_title: 'Armá tu combinación. El precio baja solo.', wholesale_text: 'No hace falta repetir modelo ni ser revendedor: cuenta el total de perfumes de tu pedido.',
    advice_title: '¿No sabés cuál elegir?', advice_text: 'Contanos qué buscás y te recomendamos por WhatsApp, de persona a persona.',
    about_title: 'Detrás de MURI está Thiago.', about_text: 'Vendemos perfumes árabes y de diseñador, y Thiago te asesora personalmente para que elijas con tranquilidad, compres uno o armes un pedido por mayor.',
    about_points: ['Solo perfumes originales', 'Envíos en el día por moto y al interior por Correo Argentino', 'Coordinamos el pago y la entrega por WhatsApp'], media: [], cat_images: [],
    founder_photo: '', business_photo: '', instagram_title: 'Aprendé de perfumes con nosotros', instagram_text: 'Novedades, comparaciones y consejos para elegir y usar mejor tus fragancias.', instagram_images: [], new_order: [] }
}
