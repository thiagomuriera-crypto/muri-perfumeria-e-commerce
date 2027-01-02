# MURI Perfumería

Tienda (React + Vite), base de datos y permisos (Supabase), alojamiento (Netlify).

## Dos modos
- **Demostración** (sin variables de entorno): catálogo del Excel, todo se guarda en el navegador, panel sin contraseña, sin indexar.
- **Real** (con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`): la base valida precios, stock y permisos; el panel exige ingresar.

## Comandos
| | |
|---|---|
| `npm install` / `npm run dev` | desarrollo |
| `npm test` | escalas, mensaje, reglas de productos, importador, copia, buscadores y configuración |
| `npm run test:db` | migración, permisos, stock y concurrencia en un Postgres local descartable |
| `node tests/portada.cjs` | encabezado, banners y beneficios de 320 a 1920 px (Playwright, con la web servida en `localhost:4173`) |
| `node tests/tarjetas.cjs` | categorías, marcas, tarjetas y carrusel de 320 a 1920 px (igual que la anterior) |
| `node tests/mayorista.cjs` | armador de combinaciones y cómo comprar (igual que las anteriores) |
| `node tests/novedades.cjs` | recién llegados, su orden en el panel y el asesoramiento (igual que las anteriores) |
| `node tests/confianza.cjs` | quiénes somos, canales, envíos, mapa, preguntas, pie y su carga desde el panel (igual que las anteriores) |
| `node tests/catalogo.cjs` | buscador, filtros, orden, estados de stock y fichas en siete anchos (igual que las anteriores) |
| `node tests/carrito.cjs` | carrito y pedido de prueba: escalones, cantidades, vaciado, cambios de stock y precio, y que nada tape precios ni botones (igual que las anteriores) |
| `node tests/panel.cjs` | panel: altas, edición, validación, choques, importación, pedidos, teclado y tres anchos (igual que las anteriores) |
| `node tests/produccion.cjs` | compila aparte el modo real con una base simulada: nada pendiente, vacío ni sin destinatario a la vista (no necesita servidor ni cuentas) |
| `npm run revisar` | **todo junto**: compila y corre todas las pruebas; dice qué no pudo probar |
| `npm run verificar:sitio -- URL` | control de un sitio ya publicado, desde afuera y sin tocar datos |
| `bash tests/supabase.sh` | runbook sobre un Supabase local completo (necesita Docker) |
| `node tools/plantillas.mjs` | rehace las planillas de `docs/lanzamiento` |
| `bash scripts/respaldo.sh` | respaldo y recuperación de la base (los datos van fuera del repositorio) |
| `npm run build` | versión para Netlify, con una página HTML por perfume |
| `npm run build:preview` | vista previa autocontenida |

## Puesta en marcha (necesita autorización del dueño)
Lista completa, con ambiente de prueba y controles: [docs/INFRAESTRUCTURA.md](docs/INFRAESTRUCTURA.md). Resumen:

1. Crear un proyecto de Supabase **nuevo**, exclusivo para MURI.
2. Aplicar `supabase/migrations/0001_muri.sql` y luego `supabase/seed.sql`.
3. En Authentication: desactivar el registro público, crear el usuario del dueño y activar MFA si está disponible.
4. Ejecutar `supabase/primer_admin.sql` con el correo escrito en el editor, y `supabase/verificar.sql`: todo tiene que decir `ok`.
5. En Netlify: cargar las variables de `.env.example`. La clave secreta (`service_role`) no se usa nunca. Con `MURI_REAL=1` (ya está en `netlify.toml`) la compilación falla si falta algo: así no se publica la demostración por error.
6. En el panel: WhatsApp, stock, fotos, enlaces.
Las páginas por perfume para buscadores se generan al compilar: volver a publicar después de cambios grandes de catálogo.

El panel está en `/admin`. En el modo real no hay ningún enlace público hacia él: el dueño entra con esa dirección, su correo y su contraseña. Que no esté enlazado no lo protege; lo protegen el ingreso y los permisos de la base.

Estado, pendientes y lista de lanzamiento: [docs/HANDOFF.md](docs/HANDOFF.md).

## Reglas de negocio
Escala según el total de perfumes: 1 o 2 minorista, desde 3 mayorista para todo el pedido, sin acumular. Una oferta se aplica solo si es más baja que el precio de la escala. Hay un tercer escalón preparado y apagado (panel, Contenido). El stock es opcional y la tienda no lo muestra: vacío, se vende sin llevar la cuenta. Si se carga, baja una sola vez al confirmar y vuelve si se anula; con 0, el perfume dice "Sin stock".

## Datos
Los precios minorista y mayorista son los de las columnas de venta de la planilla, con sus centavos exactos; solo la fracción de centavo va al más cercano. El Excel de costos **no** está en el proyecto y los costos nunca se importan. Para regenerar el catálogo inicial: `python tools/catalogo_desde_excel.py archivo.xlsx`. Las notas olfativas de `tools/fichas_verificadas.json` salen de fichas publicadas por marcas y tiendas (diciembre 2026); revisarlas contra el envase. Las imágenes de `public/img` son escenas ambientales propias, rotuladas como ilustrativas; no representan ningún perfume (`tools/render_bottles.py`).
