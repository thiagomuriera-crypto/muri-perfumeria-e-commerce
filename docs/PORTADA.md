# Portada animada

Muestra un perfume por vez con su frasco, las fotos de algunas de sus notas y un fondo según su personalidad. Código: `src/pages/cine.tsx` y `src/cine.css`. Datos: `src/data/escenas.ts`.

## Sumar un perfume
1. Recortar el frasco con fondo transparente (WebP, unos 700 px de alto) y sumarlo al archivo de frascos: `{"slug-del-perfume": "img/frascos/slug-del-perfume.webp"}`.
2. Agregar una línea en `ESCENAS`: slug, clima, frase, altura y notas. Las animaciones son las mismas para todos.
3. Si falta un ingrediente: foto recortada en `public/img/notas/`, su nombre en `NOTAS` y su autor en `src/data/creditos.json`.

Nombre, marca, precio, stock y compra salen del catálogo. Un perfume sin precio, sin stock u oculto deja de mostrarse solo. Hoy las escenas se editan en el código, no desde el panel.

## Frascos
Son fotos privadas: no van al repositorio. Se suman al compilar con `MURI_FRASCOS=archivo.json` y copiando las imágenes a la carpeta publicada. Sin frascos, la portada muestra los banners editables de siempre.

## Comportamiento
Cambia cada 7 segundos; se detiene con el botón de pausa, al pasar el cursor por los datos de compra, al navegar con teclado y fuera de la vista. Después de usar los botones de compra queda en pausa. Con movimiento reducido muestra la composición completa y quieta. Son animaciones CSS más un lienzo de partículas, sin bibliotecas adicionales.

## Notas olfativas y fuentes
Se representan solo algunas notas de cada perfume, todas presentes en estas fuentes. Las que no tienen una foto apropiada (vainilla, azahar, mandarina verde) no se muestran.

| Perfume | Notas representadas | Fuente |
| --- | --- | --- |
| Khamrah | Canela, nuez moscada, praliné, dátiles | Ficha del catálogo |
| Odyssey Mandarin Sky | Mandarina, azafrán, caramelo, salvia | https://www.parfumo.com/Perfumes/Armaf/odyssey-mandarin-sky |
| 9PM Night Out | Pitahaya, lavanda, manzana, toffee, cardamomo | https://afnan.com/products/9pm-night-out |
| Yara Candy | Frutilla, gardenia, grosella negra | https://lattafa-usa.com/products/yara-candy |
| Hawas Ice | Manzana, anís estrellado, limón, ciruela, cardamomo | Ficha del catálogo |
| Liquid Brun | Canela, cardamomo, praliné | Ficha del catálogo |
| Her Confession | Nardo, jazmín, canela | https://www.lattafa.com/product/her-confession/ |
| Vulcan Feu | Mango, jazmín, jengibre, limón | https://www.parfumo.com/Perfumes/french-avenue/vulcan-feu |

## Imágenes
- Ingredientes: fotografías de Flickr con licencia CC BY 2.0, recortadas. Autores en `src/data/creditos.json` y en el botón «Créditos de las fotos».
- Fondos: generados con `tools/render_ambientes.py`.

Prueba: `node tests/escenas.cjs` (las instrucciones están en el archivo).
