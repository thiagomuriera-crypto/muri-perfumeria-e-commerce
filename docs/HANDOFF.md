# MURI: estado del proyecto

Documento de continuidad. No contiene datos privados, claves ni costos. Última actualización: 27/12/2026.
El objetivo actual es una **versión candidata para revisión**. No está publicada ni conectada a ningún servicio.

## Etapas
| Etapa | Estado | Commit |
|---|---|---|
| Portada: encabezado, banners y beneficios | aprobada | `8f603a2` |
| Categorías, marcas, tarjetas y más elegidos | aprobada | `1a419df` |
| Mayorista y cómo comprar | aprobada | `a2170bc` |
| Recién llegados y asesoramiento | aprobada | `6ce06c8` |
| Confianza, envíos, zona, preguntas y pie | aprobada (textos ajustados en la etapa siguiente) | `a39d702` |
| Catálogo y fichas | aprobada | `626f172` |
| Carrito y pedido por WhatsApp | en revisión | misma rama y PR 1 |
| Panel y seguridad | pendiente | |
| Auditoría integral | pendiente | |

## Reglas que no se tocan sin el dueño
- Precios, escala por total de unidades (1-2, 3-5, 6+), márgenes y stock.
- Publicar, contratar, conectar cuentas o cargar claves.
- Nada inventado: testimonios, estadísticas, reputación, notas olfativas, fechas, transportes, costos ni horarios.
- Datos confirmados: más de 2 años de trayectoria, retiro coordinado en Remedios de Escalada, envíos a todo el país y entrega en el día según cobertura.

## Cómo se comporta lo que falta
- **Demostración:** un aviso discreto dice qué contenido real falta.
- **Modo real:** lo que no tiene datos no aparece. Sin un WhatsApp válido no hay botones de WhatsApp, no se muestra el asesoramiento y no se puede enviar el pedido.
- Mercado Libre muestra ventas y reputación solo si hay enlace y se marcó que fueron revisadas. Un testimonio no se guarda sin confirmar el permiso.
- El mapa usa solo la localidad. Si Google no responde, quedan la zona escrita y el enlace.

## Catálogo y fichas: cómo funciona
- **Buscador:** ignora acentos, mayúsculas, signos y espacios de más. Busca en marca, nombre, género, familia, concentración, contenido y notas. Encabezado y catálogo usan la misma función (`finder` en `src/lib/util.ts`).
- **Filtros:** dentro de un grupo suman; entre grupos se cruzan. Cada opción muestra cuántos perfumes quedarían. Viajan en la dirección, así que se pueden compartir. "Limpiar filtros" conserva la búsqueda y el orden.
- **Orden:** siempre por precio minorista; los empates van por nombre. No cambia al sumar perfumes al carrito.
- **Stock:** sin dato = "Stock a confirmar" (se puede pedir); 0 = "Sin stock" (no se agrega); sin precio = "Consultar precio" (no se agrega).
- **Ficha:** escalones, mezcla y ahorro salen de `src/lib/pricing.ts`, igual que el carrito. Los datos sin verificar se nombran como pendientes, no se completan. De 73 perfumes, 14 tienen notas, género y familia; 41, contenido; 45, concentración.

## Carrito y pedido: cómo funciona
- **Dos pasos:** perfumes, y después entrega. Precio por la suma de unidades, con ahorro contra el precio minorista.
- **Estado del pedido:** es una franja del encabezado (`OrderBar`). No hay avisos del pedido flotando sobre el contenido.
- **Datos mínimos:** nombre y modalidad (retiro, envío o en el día). El envío pide localidad y provincia; la entrega en el día, barrio o localidad. No se pide dirección, teléfono ni datos de pago.
- **Cambios de stock o precio:** al abrir el carrito, o al volver a la pestaña, se releen. Si algo cambió, se ajusta, se recalcula y se avisa.
- **Demostración:** arma un mensaje marcado como prueba y **no abre WhatsApp**, aunque haya un número cargado.
- **Modo real:** la base valida lo mismo que la pantalla (`src/lib/checkout.ts` y `create_order`): datos completos, destinatario, producto publicado con precio, stock y total. Un reintento sin cambios no duplica el pedido. WhatsApp se abre solo si la base lo aceptó, y el cliente tiene que enviar el mensaje.
- **Stock:** no se descuenta con el carrito ni con el mensaje; solo cuando el dueño confirma la venta.
- **Migración:** se editó `0001_muri.sql` porque todavía no se aplicó en ninguna base. Agrega la entrega en el día y la localidad (`orders.place`), visible solo para el administrador.

## Pruebas
Con `npm run build` y `dist` servido en `localhost:4173`:

| Prueba | Cubre |
|---|---|
| `npm test` | precios, mensaje, importador y reglas del contenido |
| `node tests/portada.cjs` | portada |
| `node tests/tarjetas.cjs` | categorías, marcas y tarjetas |
| `node tests/mayorista.cjs` | armador y cómo comprar |
| `node tests/novedades.cjs` | recién llegados, orden y asesoramiento |
| `node tests/confianza.cjs` | quiénes somos, canales, envíos, mapa, preguntas, pie y panel |
| `node tests/catalogo.cjs` | buscador, filtros, orden, stock, fichas y siete anchos |
| `node tests/carrito.cjs` | escalones, cantidades, vaciado, cambios de stock y precio, pedido de prueba, superposiciones en siete anchos |
| `node tests/recorrido.cjs [planilla.xlsx]` | compra completa y panel |
| `node tests/produccion.cjs` | modo real con base simulada y la política de seguridad de `netlify.toml` (sin servidor) |
| `npm run test:db` | base de datos, permisos y concurrencia (necesita Postgres) |

## Lista de lanzamiento
**Datos del dueño**
- [ ] Precio desde 6 unidades (hoy es una estimación provisoria de la demostración; no está en la base).
- [ ] Precio de los 6 perfumes sin precio y del perfume repetido en la planilla.
- [ ] Stock real.
- [ ] Más vendidos y novedades reales, con su orden.
- [ ] Número de WhatsApp.
- [ ] Enlaces de Instagram y Mercado Libre; ventas y reputación verificadas.
- [ ] Fotos reales: Thiago, depósito, productos, despachos y videos.
- [ ] Testimonios con permiso.
- [ ] Confirmar los textos de "Quiénes somos", incluido el nombre.
- [ ] Política de cambios y devoluciones, y textos legales que correspondan. Hoy la web no promete ninguna.

- [ ] Datos olfativos, contenido y concentración verificados de los perfumes incompletos.

**Técnico, con autorización**
- [ ] Definir cuánto tiempo se guardan los pedidos con nombre y localidad, y avisarlo en el texto legal.
- [ ] Base nueva y exclusiva, usuario del dueño y permisos (pasos en el README).
- [ ] Publicación en Netlify, dominio y variables.
- [ ] Probar el mapa de Google, la subida de imágenes y WhatsApp en la web publicada.
- [ ] Probar en celulares reales.
