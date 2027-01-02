# Puesta en marcha: runbook

**Nada de esto está hecho.** No hay cuentas creadas, servicios conectados ni versiones publicadas. ONN POINT no se toca: MURI usa proyectos propios.

Cada paso dice qué ejecutar y qué tiene que pasar. Si algo no coincide, se frena ahí.

## Dónde estamos (28/12/2026)
**Supabase: bloqueado por cupo.** La cuenta disponible ya usa todo su cupo gratuito en proyectos ajenos a MURI. El límite gratis es de [dos proyectos activos por persona](https://supabase.com/docs/guides/platform/billing-on-supabase), sumando todas las organizaciones que esa persona posee o administra: crear otra organización con la misma cuenta no agrega lugar. No se creó ni se modificó nada. **Decisión de Thiago (28/12/2026): opción D, seguir en local.** Las demás quedan para cuando quiera el sitio en la nube:

| Opción | Costo | Qué implica |
|---|---|---|
| A. Pausar él mismo un proyecto que no use | $0 | Los pausados no cuentan. El que se pausa deja de funcionar hasta reactivarlo |
| B. Que otra persona de MURI sea dueña de la cuenta | $0 | Consultar antes con Supabase si corresponde en este caso |
| C. Plan pago en una organización de MURI | [desde USD 25 por mes](https://supabase.com/docs/guides/platform/billing-faq) | No autorizado hoy |
| D. Seguir con Supabase local | $0 | Ya funciona (parte A). No sirve para mostrar el sitio a otros |

Producción va a necesitar otro lugar además del de prueba: conviene decidir los dos juntos.

**Netlify: sin conexión.** Para armar el sitio de prueba no hace falta dar acceso a la cuenta: lo crea Thiago con la parte C. El plan gratis [no cobra y trae 300 créditos por mes](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/); cada publicación usa 15 y, si se acaban, el sitio se pausa.

## Opciones de salida (enero de 2027, a decidir)
Precios leídos por buscador en los sitios oficiales: confirmar en pantalla antes de contratar.

| | Simple | Completa |
|---|---|---|
| Cómo funciona | catálogo fijo; el carrito arma el pedido y abre WhatsApp | base de datos, panel en línea e historial de pedidos |
| Cambiar precios, textos o fotos | se edita el repositorio y se vuelve a compilar | el dueño, desde el panel |
| Base de datos | no usa | [Supabase Pro, desde USD 25 por mes](https://supabase.com/pricing), porque no queda cupo gratis |
| Alojamiento | [Cloudflare Pages](https://pages.cloudflare.com/), gratis y sin tope de tráfico | el mismo |
| Falta programar | una etapa "sin base" explícita, sin panel y que nunca sea la demostración; encabezados y rutas de Cloudflare | adaptar candado, encabezados y rutas a Cloudflare, o seguir con Netlify |

- **Netlify gratis:** 300 créditos por mes, [20 por GB y 15 por publicación](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/); al agotarse, pausa los sitios de la cuenta. No compartir cuenta con otro negocio.
- **Fotos:** no están en este repositorio porque es público. Para publicarlas desde acá, primero hay que pasarlo a privado.
- **Dominio `.com.ar`:** [$8.500 por año en NIC Argentina](https://nic.ar/es/dominios/aranceles), con CUIT o CUIL y clave fiscal. Lo registra el dueño a su nombre.
- **Correo Argentino:** [no admite líquidos inflamables](https://www.correoargentino.com.ar/que-productos-no-puedo-enviar-por-correo-argentino). Los perfumes no figuran por nombre, pero llevan alcohol. Resolver antes de abrir.

## Qué tiene que autorizar Thiago
| # | Decisión | Para qué | Hace falta para |
|---|---|---|---|
| 1 | Con qué cuentas (correo y titular) se crean Supabase y Netlify | que queden a su nombre y separadas de ONN POINT | prueba |
| 2 | Cómo conseguir lugar para el proyecto de Supabase de prueba (ver "Dónde estamos") | base, ingreso y fotos | prueba |
| 3 | Crear el sitio de Netlify de prueba y darle acceso a este único repositorio | publicar la prueba | prueba |
| 4 | Fusionar el PR 1 a `main`, o publicar la prueba desde la rama | elegir de dónde se compila | prueba |
| 5 | Cargar el WhatsApp comercial en el panel de prueba | recibir pedidos de prueba | prueba |
| 6 | Stock real de los 57 perfumes con precio | vender | producción |
| 7 | Permiso escrito de las fotos, o fotos propias | reemplazar "Foto pendiente" | producción (puede salir sin fotos si lo decide) |
| 8 | Transportista que acepte perfumes con alcohol | envíos nacionales | producción |
| 9 | Textos legales, cambios y devoluciones, y cuánto tiempo se guardan los pedidos | cumplir y avisar | producción |
| 10 | Segundo proyecto y segundo sitio para producción, con su costo | no mezclar con la prueba | producción |
| 11 | Dominio, a su nombre | dirección definitiva | producción |
| 12 | Aparecer en buscadores (`MURI_INDEX=1`) y fecha de apertura | lanzamiento | producción |
| 13 | Si el repositorio sigue público, y qué hacer con su correo, visible en los primeros commits | privacidad | cuando quiera |

## A. Antes de tocar servicios
```bash
npm ci
```
```bash
npm run revisar
```
Compila, levanta la web local y corre todas las pruebas. Tiene que terminar con `0 con fallas`. Lo que no pudo probar lo dice (`NO PROBADO`). Con la planilla y las herramientas opcionales:
```bash
EXCEL=/ruta/planilla.xlsx POSTGREST=/ruta/postgrest AXE=/ruta/axe.min.js npm run revisar
```

Contra un Supabase local completo (Postgres 17, ingreso, permisos y depósito de fotos oficiales). Usa Docker, no necesita cuentas y recorre las partes B, D y F:
```bash
SUPABASE=/ruta/al/cli/supabase bash tests/supabase.sh
```

## B. Supabase de prueba
- [ ] Desde la cuenta elegida, crear en [supabase.com/dashboard/new](https://supabase.com/dashboard/new) una organización `MURI`, separada de cualquier otra, en plan Free. Si pide tarjeta o muestra un costo, frenar.
- [ ] Proyecto **nuevo**, de nombre `muri-staging`, en São Paulo (`sa-east-1`). Antes de ejecutar nada, leer el nombre del proyecto en pantalla.
- [ ] Editor SQL: ejecutar `supabase/migrations/0001_muri.sql` y después `supabase/seed.sql`. Es la única migración y no depende de otro proyecto. Si falla, no sigue: borrar el proyecto y empezar de nuevo.
- [ ] Authentication: desactivar el registro público y el ingreso anónimo, y exigir 12 caracteres o más, como en `supabase/config.jsonc`. Crear el usuario del dueño con contraseña propia y confirmar el correo. Activar doble factor si el plan lo permite.
- [ ] Editor SQL: pegar `supabase/primer_admin.sql`, escribir el correo **en el editor** y ejecutar. Se niega si no existe el usuario, si no está confirmado o si ya hay un administrador.
- [ ] Editor SQL: ejecutar `supabase/verificar.sql`. Las 16 filas tienen que decir `ok`: seguridad por fila, permisos, un administrador, 73 perfumes, stock sin inventar, depósito de fotos.
- [ ] Revisar los avisos de seguridad del propio Supabase.

## C. Netlify de prueba
El sitio de prueba tiene un candado propio (`netlify/edge-functions/candado.js`): corre antes de cada página, archivo e imagen y pide usuario y clave. Si falta la clave o la etapa, responde "cerrado". `noindex` va además, no en su lugar.

- [ ] En [app.netlify.com](https://app.netlify.com), equipo propio de MURI, en plan Free. Si pide tarjeta, frenar.
- [ ] Al instalar la aplicación de Netlify en GitHub, elegir **Only select repositories** y marcar solo `muri-perfumeria-e-commerce`.
- [ ] Sitio nuevo, de nombre inequívoco (por ejemplo, `muri-staging`), con la rama de producción del sitio en `claude/catalogo-y-fichas`. No hace falta fusionar a `main`.
- [ ] **Antes de la primera publicación**, cargar estas variables. Sin ellas no compila:

| Dato | Dónde va | ¿Secreto? |
|---|---|---|
| `VITE_SUPABASE_URL` | variables de Netlify | no |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | variables de Netlify | no: la protección son los permisos de la base |
| `VITE_MURI_ETAPA` | variables de Netlify: `prueba` (en el sitio de producción, `produccion`) | no |
| `MURI_CLAVE_PRUEBA` | variables de Netlify, marcada como secreta. 16 caracteres o más, distinta de cualquier otra. Usuario: `muri` | **sí** |
| `SITE_URL` | variables de Netlify, solo en producción y con el dominio definitivo. Sin ella, `MURI_INDEX=1` corta la compilación | no |
| `MURI_INDEX` | **no cargar en la prueba** | no |
| `sb_secret_…` o `service_role` | en ningún lado: el proyecto no la usa y la compilación se corta si aparece | **sí** |
| Conexión a la base (`MURI_DB_URL`) | solo en la computadora de quien hace el respaldo | **sí** |
| WhatsApp del negocio | panel, Contenido, Contacto | no va en el código; en la web publicada es visible |

Si falta alguna de las tres primeras, no compila: nunca se publica la demostración por error. Sin `MURI_INDEX=1`, todas las páginas salen con `noindex`.

- [ ] Opcional: Netlify también ofrece [proyectos privados](https://docs.netlify.com/manage/security/secure-access-to-sites/project-visibility/). En Free los ve solo el dueño del equipo, así que con esa opción nadie más puede revisar, ni el control de abajo entrar.
- [ ] Abrir el sitio en una ventana privada: tiene que pedir la clave antes de mostrar nada.
- [ ] Control desde afuera, sin permisos y sin tocar datos. La clave se escribe sin que quede en pantalla:
```bash
read -rs MURI_CLAVE_PRUEBA && export MURI_CLAVE_PRUEBA
```
```bash
npm run verificar:sitio -- https://EL-SITIO-DE-PRUEBA.netlify.app
```
Tiene que terminar en `Todo en orden desde afuera`. Revisa rutas, 404, encabezados, indexación, claves, que sea la versión real, que nadie lea pedidos ni cambie precios sin sesión y que el registro esté cerrado. Muestra a qué base apunta: comprobar que sea la de MURI.

## D. Prueba a mano en el sitio de prueba
- [ ] `/admin` pide ingreso. Una cuenta sin permiso no entra.
- [ ] Sin WhatsApp cargado, el carrito no deja pedir. Cargarlo (54 9, área y número) y comprobar que sí.
- [ ] Usar solo datos inventados y un número ficticio: `5491100000000`.
- [ ] Un pedido con cada modalidad queda en el panel y muestra el mensaje. **En la etapa de prueba WhatsApp nunca se abre.** El envío real se prueba recién en producción, con el dueño.
- [ ] Pedidos de 2, 3 y 6 unidades: el total del mensaje es igual al del panel, con centavos.
- [ ] Sin stock cargado se confirma la venta y no se lleva la cuenta. Con stock, descuenta una vez y anular devuelve solo lo descontado.
- [ ] Comprobar en Productos: 57 con precio y 16 sin precio, con stock 0.
- [ ] Fotos: subir una propia, reemplazarla y deshacer. Un archivo que no es imagen se rechaza.
- [ ] Freno de abuso: 9 pedidos seguidos desde la misma conexión; el noveno se rechaza. Depende de que llegue `cf-connecting-ip`.
- [ ] Consola del navegador sin errores de política de contenido, con el mapa y las fotos a la vista.
- [ ] iPhone y Android reales: teclado en el paso de entrega, último campo y botón accesibles.
- [ ] Respaldo y recuperación (parte F) contra una base descartable.
- [ ] Al terminar, limpiar: panel, volver el stock a vacío y deshacer las fotos. Los pedidos de prueba no se borran desde el panel; quedan en este proyecto, que nunca pasa a ser producción.

## E. Producción
- [ ] Repetir B y C con proyecto y sitio **nuevos**: los de prueba tienen pedidos ficticios.
- [ ] Limitar `*.supabase.co` en la política de contenido a la dirección exacta del proyecto.
- [ ] Panel, Copia, "Abrir una copia": traer lo preparado en la demostración, revisando antes de aplicar. El catálogo inicial ya está, así que conviene "Completar y reemplazar".
- [ ] Cargar aparte lo que la copia no lleva: WhatsApp y testimonios con permiso. Volver a cargar las fotos desde las originales, que tienen mejor calidad.
- [ ] `VITE_MURI_ETAPA=produccion`: quita el candado y habilita WhatsApp. No cargar `MURI_CLAVE_PRUEBA`.
- [ ] Dominio a nombre de Thiago, HTTPS y `SITE_URL`.
- [ ] El día del lanzamiento: `MURI_INDEX=1`, volver a compilar y controlar:
```bash
npm run verificar:sitio -- https://EL-DOMINIO --indexable
```

## F. Respaldo y vuelta atrás
**Web:** en Netlify, Deploys, elegir la versión anterior y publicarla. No cambia la base.

**Base:** hace falta `pg_dump` 17 o posterior, la versión de Supabase; si es más viejo, el comando lo avisa. Hacer un respaldo antes de cada cambio de estructura y con la frecuencia que decida Thiago. La conexión se copia de Supabase (Connect) y se escribe sin guardarla en un archivo:
```bash
read -rs MURI_DB_URL && export MURI_DB_URL
```
```bash
bash scripts/respaldo.sh guardar ~/respaldos-muri
```
Incluye catálogo, contenido, pedidos e historial. **Tiene datos de clientes:** guardarlo cifrado y nunca acá; el comando se niega a escribir dentro del repositorio.

Para recuperar: proyecto nuevo, aplicar solo la migración (**sin** `seed.sql`), y con `MURI_DB_URL` apuntando a ese proyecto:
```bash
bash scripts/respaldo.sh restaurar ~/respaldos-muri/ARCHIVO.sql
```
Se niega a pisar una base con productos o pedidos, y si algo falla no deja nada a medias. Después, `primer_admin.sql`. No incluye las fotos del depósito ni los usuarios: las fotos se bajan aparte desde Storage. Si cambia la dirección del proyecto, hay que volver a cargar las fotos, porque la dirección guardada es la anterior.

La copia del panel (pestaña Copia) lleva catálogo, fotos y textos, sin pedidos ni clientes. Sirve para corregir una importación o mudarse; no reemplaza el respaldo de la base.

## G. GitHub
- [ ] Proteger `main`: sin envíos directos y con revisión.
- [ ] Activar el escaneo de secretos y el bloqueo al subirlos.
- [ ] Nunca subir: planilla de costos, `.env`, clave secreta, teléfono, respaldos, permisos de fotos ni datos de clientes.
