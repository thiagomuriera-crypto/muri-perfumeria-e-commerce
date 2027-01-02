// Cómo reconocer un original, marca por marca. Solo va lo que se pudo confirmar.
// `oficial`: lo publica la propia marca en `fuente`. Sin eso, son señales generales y no se promete QR ni verificador.
// Las demás salen de guías de autenticidad consultadas en enero de 2027. Para sumar una marca: docs/HANDOFF.md.
export interface Guia { oficial?: boolean; /** Sitio que tiene que abrir el QR. */ sitio?: string; fuente?: string; pasos: string[] }
const LOTE = 'Compará el código de lote de la caja con el del frasco: si están los dos, tienen que coincidir.', IMPRESION = 'Mirá la impresión de la caja: letras nítidas, sin errores ni colores corridos.', SELLO = 'Revisá que el envoltorio esté firme, sin cortes ni pegado de nuevo.'
export const GENERAL: Guia = { pasos: [SELLO, LOTE, IMPRESION] }
export const MARCAS: Record<string, Guia> = {
  Lattafa: { oficial: true, sitio: 'verify.lattafa.com', fuente: 'https://lattafa.com/spot-a-fake/', pasos: ['Buscá en el envase la etiqueta holográfica 3D con el código QR.', 'Inclinala: el dibujo del fondo cambia y rodea al QR.', 'Escaneá el QR con la cámara y fijate que abra verify.lattafa.com.', 'Un original figura como auténtico y con pocos escaneos. Si tiene más de 1.500, la etiqueta puede ser una copia.'] },
  Afnan: { oficial: true, fuente: 'https://support.afnan.com/en/support/solutions/articles/205000067605-how-to-verify-your-product-is-authentic', pasos: ['Abrí la caja: el código QR está adentro del envase.', 'Escanealo con el celular. Te lleva a la página de verificación de Afnan.', 'Verde: es auténtico. Naranja: ese código ya se escaneó antes, y te muestra cuántas veces. Rojo: el código no es válido.'] },
  'French Avenue': { oficial: true, sitio: 'verify.fragranceworld.ae', fuente: 'https://frenchavenue.com/pages/faq', pasos: ['Buscá el código QR: la marca informa que cada frasco trae uno.', 'Escanealo y fijate que abra verify.fragranceworld.ae, el sitio de Fragrance World, la empresa de French Avenue.', 'Si la página dice que el código no existe, no es válido.'] },
  'Al Haramain': { oficial: true, sitio: 'shop.alharamainperfumes.com', fuente: 'https://shop.alharamainperfumes.com/default/authenticity-security-code', pasos: ['Buscá la etiqueta de seguridad. No tiene que estar dañada ni pegada de nuevo.', 'Escaneala con la herramienta Scan & Check, que funciona solo en shop.alharamainperfumes.com.', 'Si es original, aparece el mensaje "Verified".'] },
  Rasasi: { oficial: true, sitio: 'authentication.rasasistore.com', fuente: 'https://rasasistore.com/pages/product-authenticity', pasos: ['Buscá en el envase la etiqueta holográfica 3D.', 'Escaneá el QR y fijate que la dirección empiece con authentication.rasasistore.com.', LOTE] },
  Armaf: { pasos: ['Buscá el código de lote: Armaf informa que todo original lo lleva y que se puede consultar con el fabricante.', 'Mirá la terminación del frasco y el logo: bien centrado y sin rebabas.', SELLO] },
  'Maison Alhambra': { pasos: [SELLO, LOTE, IMPRESION] },
  Rayhaan: { pasos: ['Compará el nombre y el diseño de la caja y del frasco con los del sitio de Rayhaan.', 'Buscá el código de lote, aparte del código de barras: suele estar en la solapa de la caja y en la base del frasco.', SELLO] },
  Zimaya: { fuente: 'https://support.zimayaperfumes.com/en/support/solutions/folders/205000110765', pasos: [SELLO, LOTE, 'Zimaya tiene una guía de autenticidad en su sitio de soporte y recibe consultas con fotos de la caja y el frasco.'] },
  'Calvin Klein': { pasos: ['Compará el código de lote de la base del frasco con el de la caja: tienen que coincidir.', 'El frasco de CK One es de vidrio esmerilado, con tapa metálica a rosca que gira suave.', SELLO] },
  Montale: { fuente: 'https://montaleparfums.com/en/content/9-counterfeiting', pasos: ['Revisá el frasco metálico: color parejo, sin burbujas ni partes saltadas.', 'Montale aclara que el color del frasco puede variar según la región: una diferencia de tono no quiere decir que sea falso.', SELLO] },
  Riiffs: { pasos: ['Fijate que la caja esté en buen estado y tenga su código de lote, como recomienda Riiffs.', 'La caja tiene que indicar el nombre, el contenido y la concentración.', SELLO] },
  Bharara: GENERAL, 'Jo Milano': GENERAL
}
export const guia = (marca: string): Guia => MARCAS[marca] ?? GENERAL
