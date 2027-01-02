# MURI: estado del proyecto

Documento de continuidad. No contiene datos privados, claves ni costos. Última actualización: 28/12/2026.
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
| Carrito y pedido por WhatsApp | aprobada | `207bab5` |
| Panel, persistencia y seguridad | aprobada (correcciones en la auditoría) | `8bc5eb8` |
| Auditoría final integral | aprobada en general | `2a2c86e` |
| Datos reales: precios, disponibilidad, logística, fotos e infraestructura | aprobada con correcciones | `bba8f30` |
| Versión candidata: centavos, dos escalones, fotos pendientes, entrega sin pie fijo, WhatsApp y puesta en marcha | aprobada para pruebas de integración | `9f61d91` |
| Prueba (staging): candado, etapa explícita, runbook sobre Supabase local y planillas de lanzamiento | hecha en local. El dueño decidió seguir en local por ahora; la nube queda en espera | misma rama y PR 1 |
| Cierre operativo en local: puesta a punto, copia portable y buscadores | hecha, para revisión | misma rama y PR 1 |

## Reglas que no se tocan sin el dueño
- Precios, escala por total de unidades (1-2 minorista, desde 3 mayorista), márgenes y stock.
- Publicar, contratar, conectar cuentas o cargar claves.
- Nada inventado: testimonios, estadísticas, reputación, notas olfativas, fechas, transportes, costos ni horarios.
- Datos confirmados: más de 2 años de trayectoria, retiro coordinado en Remedios de Escalada, motomensajería y envíos nacionales, ambos a cotizar. Hay un WhatsApp comercial confirmado: el dueño lo tiene y no se escribe en este repositorio.

## Cómo se comporta lo que falta
- **Sin verificar, no se muestra:** más vendidos, novedades (sección y banner), Instagram, Mercado Libre, testimonios y contadores aparecen solo al cargarlos en el panel. En su lugar, la portada muestra "Explorá el catálogo", con un perfume por marca. Con 3 o más marcados como destacados en el panel pasa a "Fragancias destacadas", sin decir que sean los más vendidos.
- **Dos escalones:** 1 o 2 minorista; desde 3, mayorista para todo el pedido, también en 6, 11, 12 o más. Es la planilla del dueño, no una escala nueva. El código conserva un tercer escalón desde 6, **apagado**: aparece solo si se activa en Contenido y además hay precios cargados. La base exige lo mismo.
- **Centavos:** los precios son los de la planilla, exactos. Se guardan como decimal exacto y se suman en centavos enteros, en la web y en la base. Una fracción de centavo no se puede cobrar: va al centavo más cercano, hacia arriba. La lista actual no trae centavos.
- **Fotos:** sin foto autorizada se ve "Foto pendiente".
- **Etapas:** `VITE_MURI_ETAPA` es obligatoria con base real. En `prueba`, WhatsApp nunca se abre, la tienda y el panel avisan que es una prueba y un candado pide clave. Solo `produccion` habilita el envío.
- **Modo real:** lo que no tiene datos no aparece. Sin un WhatsApp válido no hay botones de WhatsApp, no se muestra el asesoramiento y no se puede enviar el pedido.
- Mercado Libre muestra ventas y reputación solo si hay enlace y se marcó que fueron revisadas. Un testimonio no se guarda sin confirmar el permiso.
- El mapa usa solo la localidad. Si Google no responde, quedan la zona escrita y el enlace.

## Portada animada
Se activa al compilar con frascos recortados; sin ellos se ven los banners editables. Cómo sumar perfumes, fuentes de las notas y créditos: [PORTADA.md](PORTADA.md).

## Catálogo y fichas: cómo funciona
- **Buscador:** ignora acentos, mayúsculas, signos y espacios de más. Busca en marca, nombre, género, familia, concentración, contenido y notas. Encabezado y catálogo usan la misma función (`finder` en `src/lib/util.ts`).
- **Filtros:** dentro de un grupo suman; entre grupos se cruzan. Cada opción muestra cuántos perfumes quedarían. Viajan en la dirección, así que se pueden compartir. "Limpiar filtros" conserva la búsqueda y el orden.
- **Orden:** siempre por precio minorista; los empates van por nombre. No cambia al sumar perfumes al carrito.
- **Stock:** decisión del dueño: la tienda no lo muestra ni lo pide. Vacío = se puede pedir y confirmar sin llevar la cuenta; 0 puesto en el panel = "Sin stock" (no se agrega); sin precio = "Consultar precio" por WhatsApp (no se agrega). En el catálogo, 57 perfumes tienen los precios de la última lista del dueño y 16 no figuran en ella: se consultan.
- **Ficha:** escalones, mezcla y ahorro salen de `src/lib/pricing.ts`, igual que el carrito. Los datos sin verificar se nombran como pendientes, no se completan. De 73 perfumes, 14 tienen notas, género y familia; 41, contenido; 45, concentración.
- **Buscadores (`src/lib/seo.ts`):** título y descripción propios por ficha y categoría. Cada categoría tiene su dirección (`/catalogo/arabes`); filtros y búsquedas apuntan a ella o a `/catalogo`. Una categoría nueva necesita volver a compilar para responder 200. Canónicas y `sitemap.xml` salen solo con `MURI_INDEX=1` y `SITE_URL` definitivo. En los datos estructurados no hay reseñas; precio y stock no se escriben en el archivo fijo, porque quedarían viejos: los agrega la ficha al abrirse, y solo en producción.

## Carrito y pedido: cómo funciona
- **Dos pasos:** perfumes, y después entrega. Precio por la suma de unidades, con ahorro contra el precio minorista.
- **Estado del pedido:** es una franja del encabezado (`OrderBar`). No hay avisos del pedido flotando sobre el contenido.
- **Datos mínimos:** nombre y modalidad. Motomensajería pide provincia y barrio o localidad. Envío nacional pide provincia, localidad y código postal, con preferencia opcional de domicilio o sucursal. No se pide dirección, DNI, teléfono ni datos de pago.
- **Entrega:** el paso entero se desplaza junto y el total va después del formulario; nada fijo tapa los campos. La modalidad y sus datos se conservan al volver a los perfumes.
- **Costo:** el envío nunca está incluido. El carrito y el mensaje lo dicen.
- **Transportista:** el dueño envía al interior por Correo Argentino y pidió nombrarlo en los textos. El campo del panel sigue exigiendo marcar que aceptó perfumes con alcohol. Correo Argentino informa que no transporta líquidos inflamables: falta su confirmación específica.
- **Autenticidad:** `src/data/autenticidad.ts` tiene la guía de cada marca, que se ve en la portada ("100% originales") y en cada ficha. Solo se promete QR o etiqueta si lo publica la propia marca (`oficial` y `fuente`): Lattafa, Afnan, French Avenue, Al Haramain y Rasasi. Las páginas oficiales se leyeron por buscador, no abiertas. Falta comparar cada guía con una caja real. Una marca sin guía usa la general.
- **Cambios de stock o precio:** al abrir el carrito, o al volver a la pestaña, se releen. Si algo cambió, se ajusta, se recalcula y se avisa.
- **Demostración:** arma un mensaje marcado como prueba y **no abre WhatsApp**. Todos los botones muestran el destino tapado (se destapa a pedido), la dirección final y el texto. El destino de la vista previa privada sale de `VITE_DEMO_WHATSAPP`, en un archivo que git ignora.
- **Número:** 54 9, área y número, 13 dígitos. Sin eso el pedido queda deshabilitado y la base lo rechaza (`SIN_DESTINATARIO`).
- **Modo real:** la base valida lo mismo que la pantalla (`src/lib/checkout.ts` y `create_order`): datos completos, destinatario, producto publicado con precio, stock y total. Un reintento sin cambios no duplica el pedido. WhatsApp se abre solo si la base lo aceptó, y el cliente tiene que enviar el mensaje.
- **Stock:** no se descuenta con el carrito ni con el mensaje; solo cuando el dueño confirma la venta.
- **Migración:** se editó `0001_muri.sql` porque todavía no se aplicó en ninguna base. Guarda localidad, provincia, código postal y preferencia (`orders.place`, `province`, `zip`, `ship_to`), visibles solo para el administrador.

## Panel: cómo funciona
- **Productos:** lista pensada para celular con precios por escalón, stock y publicación. Se guardan juntos o no se guarda ninguno. Un valor inválido se explica; nunca se corrige solo.
- **Stock:** opcional. Vacío = sin control; 0 = "sin stock". Son estados distintos en el panel y la base.
- **Identificador:** se crea una vez y no cambia al editar el nombre. No se admiten dos perfumes con la misma marca, nombre, contenido y concentración.
- **Fotos:** la tienda no las muestra hasta marcar que son reales y que hay permiso. Se ven enteras sobre blanco, en el mismo marco que "Foto pendiente". La pestaña Fotos carga varias por nombre exacto de archivo, con vista previa y deshacer. Instructivo y pendientes: [FOTOS](FOTOS.md). Se vuelven a dibujar antes de subir, así que no viaja la ubicación.
- **Ofertas:** exigen confirmar que son reales y están vigentes.
- **Eliminar o despublicar:** un perfume que figura en un pedido no se elimina. Despublicado no se ve ni se compra, y conserva su historial.
- **Dos pantallas a la vez:** cada cambio manda el valor que se veía. Si otro lo modificó (por ejemplo, una venta), se rechaza, se muestran los datos nuevos y se conserva el resto de lo escrito.
- **Importar:** columnas a elección, vista previa con antes y después, errores por fila, confirmación y botón para deshacer. Cada fila se aplica, ya está igual o se omite con su motivo, y la confirmación dice qué filas se omiten. Las repetidas nunca se importan, aunque sean idénticas. Avisa si un precio cambia más de 30 %. Deshacer respeta lo que se vendió o editó después y lo informa. Las columnas de costos, ganancias, proveedores o clientes quedan bloqueadas y no se muestran.
- **Puesta a punto:** primera pestaña antes de abrir. Cuenta precio y foto real desde lo cargado, lleva a los faltantes, da la planilla de lo que falta y guarda el resumen de la última importación con sus motivos.
- **Copia:** un `.zip` con datos comerciales, fotos y manifiesto con la huella de cada archivo (`src/lib/paquete.ts`). La lista de lo que lleva es cerrada: no van pedidos, clientes, testimonios, costos, claves ni el WhatsApp. Al abrirla muestra los cambios antes de aplicar y ofrece dos modos: solo completar lo vacío, o reemplazar. Nunca borra un dato que la copia no tiene; el stock ya cargado se pisa solo si se pide; se puede deshacer. Lee también los respaldos `.json` anteriores.
- **Traslado a la tienda real:** la misma copia se abre desde el panel real. Las fotos se guardan con su huella como nombre, así repetirla no las duplica.
- **Banners y categorías:** `public/img/hero-*` y `cat-*` son escenas sin frascos, hechas con `tools/render_escenas.py`. Las versiones con perfumes del catálogo usan fotos privadas, así que no están en este repositorio: hoy solo van en la vista previa. En la tienda real se cargan desde Contenido: Banners, y Textos y fotos de la página principal para las categorías. Si pasaron por IA, marcar la casilla del aviso.
- **Imágenes que rotan (`more`, `cat_images`):** un banner o una categoría puede tener varias imágenes y muestra la siguiente en cada visita. El navegador guarda solo un número de visita (`muri-visita`), sin datos de la persona.
- **Imagen ilustrativa (`photo_ai`):** marca las imágenes hechas o retocadas con IA. La ficha avisa que el envase puede variar, no cuentan como foto real y no van a los datos para buscadores. Se marca al cargar o en la ficha del panel, y se va al reemplazar la foto.
- **Límites:** las fotos de la copia miden hasta 700 px si se cargaron en la demostración; conviene conservar las originales y cargarlas en la tienda real. En la prueba, 73 fotos inventadas ocuparon 1,9 MB del navegador, de unos 5 MB disponibles; con fotos reales puede variar.
- **Publicar algo incompleto:** sin precio o con stock desconocido pide confirmación, en la lista y en la ficha. Lo nuevo que llega en una copia sin esos datos entra sin publicar.
- **Vista privada:** su marco bloquea las descargas comunes. El panel usa la función de guardado de la plataforma (`saveFile` en `src/admin/kit.tsx`); si no está o se cancela, lo dice y no da la copia por hecha.
- **Pedidos:** pendiente, confirmado y cancelado. Se cargan de a 50; la búsqueda y los filtros recorren todo el historial y los totales cuentan todo. Sin stock cargado se confirma igual. Con stock cargado e insuficiente no: el panel dice cuál falta. Confirmar descuenta una vez; deshacer o cancelar una venta pide confirmación y devuelve una vez solo lo que se descontó. Cada cambio de estado queda en el historial. El pedido conserva nombres y precios del momento.
- **Demostración y real no se mezclan:** la primera guarda en el navegador; la segunda, en la base, y no incluye el código ni el catálogo de la demostración.

## Seguridad
| Riesgo | Qué lo cubre |
|---|---|
| Entrar al panel sin permiso | Ingreso obligatorio en modo real y cuenta en `admins`. Ocultar el panel no alcanza: la base vuelve a verificar cada operación |
| Leer pedidos o cambiar precios sin sesión | Permisos por fila (RLS) en todas las tablas. Sin sesión solo se lee lo publicado y se llama a `create_order` |
| Escribir salteando el panel | Productos y pedidos no admiten escritura directa, ni del administrador: solo `save_products` y `set_order_status`, que validan permiso y datos |
| Inyección y código en textos | Consultas con parámetros, textos escapados por React y política de contenido en `netlify.toml` |
| Enlaces e imágenes peligrosos | Solo enlaces https o internos e imágenes propias, controlado en el panel y en la base |
| Falsificación de solicitudes (CSRF) | La sesión viaja en un encabezado, no en cookies |
| Abuso de pedidos | 8 por origen cada 10 minutos y 30 por minuto en total. Del origen se guarda una huella, que se borra con el siguiente pedido posterior a esos 10 minutos |
| Claves | La clave secreta no se usa. La compilación se corta si detecta una |
| Que se vea el sitio de prueba | Candado antes de cada respuesta; sin clave configurada queda cerrado. `MURI_INDEX` no se acepta en prueba |
| Publicar la demostración por error | En Netlify, sin la configuración real completa, la compilación falla |

Son verificaciones en local, con Postgres descartable y respuestas simuladas. **No equivalen a haber probado producción.**

**Límites conocidos:** la sesión queda guardada en el navegador del dueño, por lo que conviene un dispositivo propio y doble factor. El freno por origen usa solo `cf-connecting-ip`, el encabezado que debería poner Cloudflare delante de Supabase; `x-forwarded-for` se ignora porque se puede inventar. **Falta comprobarlo en el proyecto real:** si ese encabezado no llega, queda solo el tope general de 30 por minuto, que además un atacante podría agotar para frenar pedidos legítimos. La búsqueda de pedidos recorre toda la tabla: alcanza para miles, no se midió con cientos de miles.

## Privacidad: decisión pendiente
Un pedido guarda nombre, modalidad, localidad, provincia, código postal y preferencia de entrega; solo lo ve el administrador. No hay plazo de conservación ni borrado automático: lo tiene que definir el dueño, con el texto legal que corresponda.

## Tipografía demorada
Si Manrope no llega en un segundo, esa visita usa la letra de espera y no la cambia después. Así nada se corre: 0 px con demoras de 0,6, 2 y 5 segundos en cinco anchos. A cambio, esa primera visita se ve con otra letra; la siguiente ya la tiene guardada.

## Pruebas
Usan precios fijos de `tests/datos`, no los del catálogo: así una lista nueva no las rompe. Del catálogo real, `tests/catalogo.test.ts` revisa que sea coherente y que `supabase/seed.sql` diga lo mismo.

Todo junto: `npm run revisar`. De a una, con `MURI_CATALOGO=tests/datos/catalogo.json npm run build` y `node tests/servidor.cjs dist 4173`, que aplica las reglas de `netlify.toml`:

| Prueba | Cubre |
|---|---|
| `npm test` | precios, mensaje, reglas de productos, importador, copia, buscadores, contenido y configuración |
| `node tests/portada.cjs` | portada |
| `node tests/tarjetas.cjs` | categorías, marcas y tarjetas |
| `node tests/mayorista.cjs` | armador, cómo comprar y estabilidad con la tipografía demorada |
| `node tests/novedades.cjs` | recién llegados, orden y asesoramiento |
| `node tests/confianza.cjs` | quiénes somos, canales, envíos, mapa, preguntas, pie y panel |
| `node tests/catalogo.cjs` | buscador, filtros, orden, stock, fichas y siete anchos |
| `node tests/carrito.cjs` | escalones, cantidades, vaciado, cambios de stock y precio, pedido de prueba, superposiciones en siete anchos |
| `node tests/panel.cjs` | panel: altas, edición, validación, choques, importación, pedidos, teclado y tres anchos |
| `node tests/preparacion.cjs` | puesta a punto, tandas, copia, recuperación en un navegador nuevo, navegador lleno, archivos dañados y marco aislado como el de la vista privada (con `dist` y `dist-preview`) |
| `bash tests/supabase.sh` | runbook completo sobre un Supabase local oficial: ingreso, permisos, depósito de fotos, candado, pedido, stock, respaldo y recuperación (necesita Docker) |
| `node tests/rutas.cjs` | rutas, 404, encabezados, política de contenido e indexación con las reglas de Netlify |
| `node tests/whatsapp.cjs` | destino y dirección final de la vista privada, sin mostrar el número; que no esté en la versión pública ni en el historial |
| `node tests/recorrido.cjs [planilla.xlsx]` | compra completa y panel |
| `node tests/produccion.cjs` | modo real con base simulada, ingreso, red caída, sesión vencida y la política de seguridad de `netlify.toml` (sin servidor) |
| `npm run test:db` | base de datos: permisos, ataques sin sesión, validación y ventas simultáneas, precios iguales entre web y base, administrador inicial, `verificar.sql`, respaldo y recuperación (necesita Postgres) |
| `POSTGREST=… bash tests/integracion.sh` | la tienda real contra PostgREST y Postgres locales: ataques por HTTP, pedido, venta, reversión, importación y 331 pedidos. Solo el ingreso está simulado |
| `AXE=… node tests/auditoria.cjs [anchos\|enlaces\|axe\|teclado\|peso]` | ocho tamaños (incluye celular acostado y 200 % de zoom), enlaces, accesibilidad, foco visible, peso y estabilidad |

## Lista de lanzamiento
**Datos del dueño**
- [ ] Si más adelante quiere un tercer precio. Hoy no hace falta: desde 3 rige el mayorista.
- [x] Hawas Ice: resuelto con la última lista de precios del dueño.
- [ ] 16 perfumes sin stock del proveedor: cargarles precio y unidades cuando vuelvan.
- [ ] Stock real de los 57 con precio.
- [ ] Más vendidos y novedades reales, con su orden.
- [ ] Cargar el WhatsApp en el panel de la tienda real.
- [ ] Transportista nacional que acepte perfumes con alcohol.
- [ ] Enlaces de Instagram y Mercado Libre; ventas y reputación verificadas.
- [ ] Permiso escrito para las fotos de los 73 perfumes ([FOTOS](FOTOS.md)).
- [ ] Fotos de Thiago, depósito, despachos y videos.
- [ ] Testimonios con permiso.
- [ ] Confirmar los textos de "Quiénes somos", incluido el nombre.
- [ ] Política de cambios y devoluciones, y textos legales que correspondan. Hoy la web no promete ninguna.

- [ ] Datos olfativos, contenido y concentración verificados de los perfumes incompletos.

**Técnico, con autorización** (paso a paso en [INFRAESTRUCTURA](INFRAESTRUCTURA.md))
- [ ] Definir cuánto tiempo se guardan los pedidos con nombre y localidad, y avisarlo en el texto legal.
- [ ] Base nueva y exclusiva, usuario del dueño y permisos (pasos en el README).
- [ ] Publicación en Netlify, dominio y variables. Comprobar que una dirección inexistente responda 404 y que un perfume nuevo abra.
- [ ] Probar el mapa de Google, la subida de imágenes y WhatsApp en la web publicada.
- [ ] Probar en celulares reales, incluida la subida de fotos.
- [ ] Desactivar el registro público, activar doble factor y limitar los intentos de ingreso.
- [ ] Limitar la política de contenido a la dirección exacta del proyecto (hoy admite `*.supabase.co`).
- [ ] Repetir los ataques simulados contra la base real antes de abrir, y comprobar el freno por origen.
- [ ] Verificar los respaldos automáticos de la base contratada.
