// Portada animada. Para sumar un perfume alcanza con una línea en ESCENAS y su frasco recortado: las animaciones son las mismas para todos.
// Nombre, marca, precio y stock NO van acá: salen del catálogo.
export type Clima = 'noche' | 'gourmand' | 'ambar' | 'citrico' | 'dulce' | 'hielo' | 'marmol' | 'tropical'
/** `luz`: color del resplandor y de las partículas. `velo`: color que oscurece el lado del texto. `cae`: las partículas bajan en vez de subir. */
export const CLIMAS: Record<Clima, { luz: string; velo: string; claro?: boolean; cae?: boolean }> = {
  noche: { luz: '#c79bff', velo: '#0b0616' }, gourmand: { luz: '#ffc274', velo: '#200a02' }, ambar: { luz: '#ffb066', velo: '#160603' }, citrico: { luz: '#fff0c2', velo: '#04405c' },
  dulce: { luz: '#fff0f5', velo: '#7d1440' }, hielo: { luz: '#eaf8ff', velo: '#062a5c', cae: true }, marmol: { luz: '#d9a55a', velo: '#f6eee3', claro: true }, tropical: { luz: '#ffcf70', velo: '#023c44' }
}
/** Ingredientes: fotografías reales con licencia CC BY 2.0. Los autores están en creditos.json. */
export const NOTAS: Record<string, string> = {
  pitaya: 'Pitahaya', pitaya2: 'Pitahaya', manzana: 'Manzana', manzana2: 'Manzana', lavanda: 'Lavanda', cardamomo: 'Cardamomo', cardamomo2: 'Cardamomo', canela: 'Canela', canela2: 'Canela', datil: 'Dátiles', datil2: 'Dátiles',
  praline: 'Praliné', praline2: 'Praliné', caramelo: 'Caramelo', caramelo2: 'Toffee', nuezmoscada: 'Nuez moscada', mandarina: 'Mandarina', mandarina2: 'Mandarina', salvia: 'Salvia', azafran: 'Azafrán', frutilla: 'Frutilla',
  grosella: 'Grosella negra', gardenia: 'Gardenia', anis: 'Anís estrellado', limon: 'Limón', ciruela: 'Ciruela', nardo: 'Nardo', jazmin2: 'Jazmín', mango: 'Mango', mango2: 'Mango', jengibre: 'Jengibre'
}
/** `notas`: hasta siete, en el orden de los lugares del escenario (las primeras son las más visibles). Una repetida suma profundidad y se nombra una sola vez.
 *  Solo notas publicadas por la marca o coincidentes en varias fuentes: el detalle está en docs/PORTADA.md. `alto`: altura del frasco, 1 = el más alto. */
export interface Escena { slug: string; clima: Clima; frase: string; alto: number; notas: string[] }
export const ESCENAS: Escena[] = [
  { slug: 'lattafa-khamrah', clima: 'gourmand', frase: 'Especias cálidas, dátiles y praliné.', alto: .74, notas: ['canela2', 'nuezmoscada', 'praline', 'datil2', 'canela', 'datil', 'praline2'] },
  { slug: 'armaf-odyssey-mandarin-sky', clima: 'citrico', frase: 'Mandarina a pleno sol, con un toque de caramelo.', alto: .82, notas: ['mandarina2', 'azafran', 'caramelo', 'salvia', 'mandarina', 'mandarina', 'mandarina2'] },
  { slug: 'afnan-9pm-night-out', clima: 'noche', frase: 'Fruta, lavanda y toffee para cuando cae la noche.', alto: .94, notas: ['pitaya2', 'lavanda', 'manzana', 'caramelo2', 'cardamomo', 'cardamomo2', 'pitaya'] },
  { slug: 'lattafa-yara-candy', clima: 'dulce', frase: 'Golosina de frutilla entre flores blancas.', alto: .92, notas: ['frutilla', 'gardenia', 'grosella', 'frutilla', 'grosella', 'gardenia', 'frutilla'] },
  { slug: 'rasasi-hawas-ice', clima: 'hielo', frase: 'Manzana helada y cítricos sobre maderas.', alto: .88, notas: ['manzana2', 'anis', 'limon', 'ciruela', 'cardamomo', 'limon', 'manzana2'] },
  { slug: 'french-avenue-liquid-brun', clima: 'ambar', frase: 'Canela y cardamomo que se funden en praliné.', alto: 1, notas: ['canela', 'cardamomo2', 'praline2', 'canela2', 'cardamomo', 'praline', 'praline2'] },
  { slug: 'lattafa-her-confession', clima: 'marmol', frase: 'Canela y flores blancas, con la calma del mármol.', alto: 1, notas: ['nardo', 'jazmin2', 'canela2', 'jazmin2', 'canela', 'jazmin2', 'nardo'] },
  { slug: 'french-avenue-vulcan-feu', clima: 'tropical', frase: 'Mango maduro encendido con jengibre.', alto: .95, notas: ['mango', 'jazmin2', 'jengibre', 'limon', 'mango2', 'mango2', 'mango'] }
]
