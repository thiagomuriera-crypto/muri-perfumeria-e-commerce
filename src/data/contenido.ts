// Contenido inicial. Los datos que MURI todavía no pasó quedan vacíos a propósito: nada se inventa.
import type { Content } from '../lib/types.ts'
export const CONTENT: Content = {
  settings: { whatsapp: '', instagram_url: '', mercadolibre_url: '', ml_sales: '', ml_reputation: '', bar: ['Precio mayorista desde 3 perfumes combinados', 'Envíos a todo el país', 'Perfumes originales'],
    shipping_text: 'Despachamos a todas las provincias. Coordinamos el transporte y el costo según tu localidad.', sameday_text: 'Si estás dentro de la zona de cobertura, lo recibís en el día. Escribinos tu barrio y te confirmamos.', pickup_text: 'Retirás en nuestro depósito de Remedios de Escalada, con día y horario acordados antes.', map_query: 'Remedios de Escalada, Lanús, Buenos Aires' },
  banners: [
    { title: 'Tu próxima fragancia está acá.', text: 'Perfumes árabes y de diseñador originales. Comprá por unidad o accedé a mejores precios desde 3 perfumes.', image: 'img/hero-1.webp', image_mobile: 'img/hero-1-m.webp', dark: true, buttons: [{ label: 'Ver perfumes', to: '/catalogo' }, { label: 'Comprá por mayor', to: '/#mayorista' }] },
    { title: 'Cuantos más perfumes llevás, menos pagás.', text: 'Combiná libremente modelos y marcas. Con 3 perfumes, todo tu pedido pasa a precio mayorista.', image: 'img/hero-2.webp', image_mobile: 'img/hero-2-m.webp', dark: false, extra: 'escala', buttons: [{ label: 'Armá tu pedido', to: '/catalogo' }] },
    { title: 'Recién llegados a MURI.', text: 'Descubrí los nuevos ingresos y sumá una fragancia distinta a tu colección.', image: 'img/hero-3.webp', image_mobile: 'img/hero-3-m.webp', dark: false, extra: 'nuevos', buttons: [{ label: 'Ver nuevos ingresos', to: '/catalogo?ver=nuevos' }] }],
  faqs: [
    { q: '¿Los perfumes son originales?', a: 'Sí. Vendemos únicamente perfumes originales, árabes y de diseñador.' },
    { q: '¿Cómo accedo al precio mayorista?', a: 'Se aplica solo. Con 3 perfumes en el carrito, todos pasan a precio mayorista; con 6 o más, pasan a precio mayorista avanzado.' },
    { q: '¿Tienen que ser todos del mismo modelo?', a: 'No. Cuenta el total de perfumes del pedido, así que podés combinar marcas y modelos como quieras.' },
    { q: '¿Cómo pago?', a: 'Armás el pedido en la web y lo terminamos por WhatsApp, donde coordinamos el pago y la entrega. En la página no se cobra nada.' },
    { q: '¿El pedido queda confirmado al enviarlo?', a: 'Todavía no. Primero verificamos la disponibilidad y te confirmamos la venta por WhatsApp.' },
    { q: '¿Hacen envíos a mi provincia?', a: 'Sí, enviamos a todo el país. También hacemos entregas en el día según la zona de cobertura.' },
    { q: '¿Puedo retirar en persona?', a: 'Sí, en Remedios de Escalada, Zona Sur. El retiro se coordina antes por WhatsApp.' }],
  testimonials: [],
  stats: [{ value: '+2 años', label: 'vendiendo perfumes originales' }],
  home: { wholesale_title: 'Armá tu combinación. El precio baja solo.', wholesale_text: 'No hace falta repetir modelo ni ser revendedor: cuenta el total de perfumes de tu pedido.',
    advice_title: '¿No sabés cuál elegir?', advice_text: 'Contanos qué buscás y te recomendamos por WhatsApp, de persona a persona.',
    about_title: 'Una perfumería que se construye cliente por cliente.', about_text: 'Hace más de dos años que vendemos perfumes árabes y de diseñador, siempre originales. Preferimos que vuelvas antes que venderte de más: por eso te asesoramos en persona, te decimos qué hay y qué no, y te acompañamos hasta que tu perfume llega.',
    founder_photo: '', business_photo: '', instagram_title: 'Aprendé de perfumes con nosotros', instagram_text: 'Novedades, comparaciones y consejos para elegir y usar mejor tus fragancias.', instagram_images: [], new_order: [] }
}
/** Marcas provisorias, solo para el modo demostración. */
export const DEMO = {
  advancedDiscount: .20,
  bestseller: ['lattafa-khamrah', 'afnan-9pm', 'lattafa-yara-moi', 'lattafa-honor-glory', 'rasasi-hawas-ice', 'lattafa-asad-bourbon', 'lattafa-eclaire', 'calvin-klein-ck-one'],
  is_new: ['french-avenue-liquid-brun', 'french-avenue-vulcan-feu', 'afnan-9pm-night-out', 'riiffs-momento', 'armaf-club-de-nuit-maleka', 'lattafa-badee-al-oud-noble-blush']
}
