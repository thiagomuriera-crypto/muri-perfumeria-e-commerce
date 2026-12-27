// Contenido inicial. Los datos que MURI todavía no pasó quedan vacíos a propósito: nada se inventa.
import type { Content } from '../lib/types.ts'
export const CONTENT: Content = {
  settings: { whatsapp: '', instagram_url: '', mercadolibre_url: '', ml_sales: '', ml_reputation: '', ml_confirmed: false, bar: ['Precio mayorista desde 3 perfumes combinados', 'Envíos a todo el país', 'Perfumes originales'],
    shipping_text: 'Despachamos a todas las provincias. Coordinamos el transporte y el costo según tu localidad.', sameday_text: 'Si estás dentro de la zona de cobertura, lo recibís en el día. Escribinos tu barrio y te confirmamos.', pickup_text: 'Retirás en nuestro depósito de Remedios de Escalada, con día y horario acordados antes.', map_query: 'Remedios de Escalada, Lanús, Buenos Aires' },
  banners: [
    { title: 'Tu próxima fragancia está acá.', text: 'Perfumes árabes y de diseñador originales. Comprá por unidad o accedé a mejores precios desde 3 perfumes.', image: 'img/hero-1.webp', image_mobile: 'img/hero-1-m.webp', dark: true, buttons: [{ label: 'Ver perfumes', to: '/catalogo' }, { label: 'Comprá por mayor', to: '/#mayorista' }] },
    { title: 'Cuantos más perfumes llevás, menos pagás.', text: 'Combiná libremente modelos y marcas. Con 3 perfumes, todo tu pedido pasa a precio mayorista.', image: 'img/hero-2.webp', image_mobile: 'img/hero-2-m.webp', dark: false, extra: 'escala', buttons: [{ label: 'Armá tu pedido', to: '/catalogo' }] },
    { title: 'Recién llegados a MURI.', text: 'Descubrí los nuevos ingresos y sumá una fragancia distinta a tu colección.', image: 'img/hero-3.webp', image_mobile: 'img/hero-3-m.webp', dark: false, extra: 'nuevos', buttons: [{ label: 'Ver nuevos ingresos', to: '/catalogo?ver=nuevos' }] }],
  faqs: [
    { q: '¿Los perfumes son originales?', a: 'Sí. Vendemos únicamente perfumes originales, árabes y de diseñador.' },
    { q: '¿Cómo accedo al precio mayorista?', a: 'Se aplica solo, según el total de perfumes del pedido: 1 o 2 van a precio minorista; de 3 a 5, a mayorista; con 6 o más, a mayorista avanzado. No hace falta ser revendedor.' },
    { q: '¿Puedo mezclar marcas y modelos?', a: 'Sí. Dos perfumes de una marca y uno de otra suman 3, y los tres pasan a precio mayorista.' },
    { q: '¿Cómo sé si hay stock?', a: 'Cada perfume muestra su estado. "Stock a confirmar" quiere decir que lo podés pedir y verificamos si está antes de cerrar la venta. Si dice "Sin stock", no se puede agregar al carrito.' },
    { q: '¿Cómo hago el pedido?', a: 'Sumás los perfumes al carrito y tocás "Finalizar pedido por WhatsApp". Se arma un mensaje con el detalle y el total para que nos lo envíes. El pedido queda confirmado cuando te respondemos y verificamos la disponibilidad.' },
    { q: '¿Cómo pago?', a: 'En la página no se cobra nada. El pago y la entrega se coordinan por WhatsApp, después de confirmar la disponibilidad.' },
    { q: '¿Hacen envíos? ¿Cuánto cuestan?', a: 'Enviamos a todo el país. El transporte y el costo se coordinan según tu localidad antes de confirmar. También hay entregas en el día, según la zona de cobertura.' },
    { q: '¿Puedo retirar en persona?', a: 'Sí, en Remedios de Escalada, Zona Sur, siempre con coordinación previa. La dirección exacta y el horario se acuerdan por WhatsApp.' }],
  testimonials: [],
  stats: [{ value: '+2 años', label: 'vendiendo perfumes originales' }],
  home: { wholesale_title: 'Armá tu combinación. El precio baja solo.', wholesale_text: 'No hace falta repetir modelo ni ser revendedor: cuenta el total de perfumes de tu pedido.',
    advice_title: '¿No sabés cuál elegir?', advice_text: 'Contanos qué buscás y te recomendamos por WhatsApp, de persona a persona.',
    about_title: 'Detrás de MURI está Thiago.', about_text: 'Hace más de dos años que vendemos perfumes árabes y de diseñador. Thiago te asesora personalmente para que elijas con tranquilidad, compres uno o armes un pedido por mayor.',
    about_points: ['Solo perfumes originales', 'Te decimos qué hay y qué no antes de coordinar el pago', 'Seguimos el pedido con vos hasta la entrega'], media: [],
    founder_photo: '', business_photo: '', instagram_title: 'Aprendé de perfumes con nosotros', instagram_text: 'Novedades, comparaciones y consejos para elegir y usar mejor tus fragancias.', instagram_images: [], new_order: [] }
}
/** Marcas provisorias, solo para el modo demostración. */
export const DEMO = {
  advancedDiscount: .20,
  bestseller: ['lattafa-khamrah', 'afnan-9pm', 'lattafa-yara-moi', 'lattafa-honor-glory', 'rasasi-hawas-ice', 'lattafa-asad-bourbon', 'lattafa-eclaire', 'calvin-klein-ck-one'],
  is_new: ['french-avenue-liquid-brun', 'french-avenue-vulcan-feu', 'afnan-9pm-night-out', 'riiffs-momento', 'armaf-club-de-nuit-maleka', 'lattafa-badee-al-oud-noble-blush']
}
