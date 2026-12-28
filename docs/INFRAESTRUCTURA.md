# Puesta en marcha: pasos y controles

**Nada de esto está hecho.** No hay cuentas creadas, servicios conectados ni versiones publicadas. Cada etapa necesita la autorización de Thiago. ONN POINT no se toca: MURI usa proyectos propios.

## 0. Antes de empezar
- [ ] Definir con qué cuentas se crea cada servicio y quién las administra. Activar doble factor en todas.
- [ ] Revisar los límites y costos vigentes de los planes de Supabase y Netlify. Contratar solo si hace falta.
- [ ] Resolver las decisiones abiertas de [HANDOFF](HANDOFF.md).

## 1. GitHub
- [ ] Revisar y aprobar el PR 1. Recién ahí, fusionarlo a `main`.
- [ ] Proteger `main`: sin envíos directos y con revisión.
- [ ] Activar el escaneo de secretos y el bloqueo al subirlos.
- [ ] Decidir si el repositorio sigue público. El código no necesita serlo.
- [ ] Nunca subir: planilla de costos, `.env`, clave secreta, teléfono, permisos de fotos ni datos de clientes.

## 2. Supabase de prueba, separado de ONN POINT
- [ ] Crear un proyecto **nuevo** para la prueba. Antes de ejecutar nada, comprobar el nombre del proyecto en pantalla.
- [ ] Ejecutar `supabase/migrations/0001_muri.sql` y después `supabase/seed.sql`.
- [ ] Authentication: desactivar el registro público, crear el usuario del dueño y activar doble factor.
- [ ] Dar permiso de administrador: `insert into public.admins (user_id) values ('<uuid del usuario>');`
- [ ] Comprobar que todas las tablas tengan RLS y revisar los avisos de seguridad de Supabase.

## 3. Claves
| Dato | Dónde va | ¿Secreto? |
|---|---|---|
| `VITE_SUPABASE_URL` | variables de Netlify | no |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | variables de Netlify | no: la protección son los permisos de la base |
| `sb_secret_…` o `service_role` | en ningún lado: el proyecto no la usa | **sí** |
| WhatsApp del negocio | panel, Contenido, Contacto | no va en el código; en la web publicada es visible, porque los clientes lo usan |

## 4. Netlify de prueba
- [ ] Crear un sitio **de prueba**, conectado a la base de prueba.
- [ ] Cargar las dos variables. Con `MURI_REAL=1` (ya está en `netlify.toml`) no se compila si falta alguna.
- [ ] Limitar el acceso o, como mínimo, evitar que los buscadores lo indexen.
- [ ] Comprobar:
  - [ ] una dirección inexistente responde 404 y una ficha abre directo;
  - [ ] no hay errores de la política de contenido en la consola;
  - [ ] el mapa y las imágenes cargan;
  - [ ] el panel pide ingreso y una cuenta sin permiso no entra;
  - [ ] el freno por origen funciona: 9 pedidos seguidos desde la misma conexión, el noveno se rechaza. Depende de que llegue `cf-connecting-ip`;
  - [ ] un pedido con cada modalidad abre WhatsApp con el destinatario y el texto correctos;
  - [ ] una venta descuenta stock una vez y anularla lo devuelve.
- [ ] Repetir en celulares reales, con iPhone y Android.

## 5. Subida de imágenes
- [ ] El depósito de imágenes lo crea la migración: solo sube el administrador, con tipos y tamaño limitados. Comprobarlo con una foto, y que sin permiso se rechace.
- [ ] Cargar solo fotos autorizadas, según [FOTOS](FOTOS.md).

## 6. Producción
- [ ] Repetir los pasos 2 a 4 con un proyecto y un sitio **nuevos**. No reutilizar los de prueba: tienen pedidos ficticios.
- [ ] En el panel: WhatsApp, stock, precios, transportista si está confirmado y textos.
- [ ] Limitar la política de contenido a la dirección exacta del proyecto (hoy admite `*.supabase.co`).
- [ ] Comprobar que haya respaldos y probar una restauración.
- [ ] Textos legales, cambios y devoluciones, y plazo de conservación de pedidos.

## 7. Dominio
- [ ] Cuando Thiago lo elija: registrarlo a su nombre, apuntarlo a Netlify, comprobar HTTPS y cargar `SITE_URL`. Volver a compilar para que las direcciones de buscadores usen el dominio.

## Volver atrás
Netlify permite restaurar la versión anterior. La base no vuelve con ella: hacer un respaldo antes de cada cambio de estructura.
