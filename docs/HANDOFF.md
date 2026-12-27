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
| Confianza, envíos, zona, preguntas y pie | en revisión | el commit que agrega este documento |
| Catálogo y fichas | sigue | |
| Carrito y pedidos | pendiente | |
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
- [ ] Confirmar los textos de "Quiénes somos", incluido el nombre y "Seguimos el pedido con vos hasta la entrega".
- [ ] Política de cambios y devoluciones, y textos legales que correspondan. Hoy la web no promete ninguna.

**Técnico, con autorización**
- [ ] Base nueva y exclusiva, usuario del dueño y permisos (pasos en el README).
- [ ] Publicación en Netlify, dominio y variables.
- [ ] Probar el mapa de Google, la subida de imágenes y WhatsApp en la web publicada.
- [ ] Probar en celulares reales.
