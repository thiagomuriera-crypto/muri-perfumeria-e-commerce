-- Control de la base recién armada. Solo lee: se puede ejecutar todas las veces que haga falta. Todo tiene que decir "ok".
with t(control, bien) as (values
  ('es la base de MURI: están sus 9 tablas', (select count(*) = 9 from pg_tables where schemaname = 'public' and tablename in ('admins','categories','products','site_content','orders','order_items','stock_movements','order_events','order_attempts'))),
  ('no hay tablas ajenas: no es la base de otro proyecto', (select count(*) = 9 from pg_tables where schemaname = 'public')),
  ('todas las tablas tienen seguridad por fila', (select bool_and(rowsecurity) from pg_tables where schemaname = 'public')),
  ('sin sesión no se escribe ninguna tabla', (select not bool_or(has_table_privilege('anon', format('public.%I', tablename), 'insert, update, delete')) from pg_tables where schemaname = 'public')),
  ('sin sesión no se leen pedidos, clientes ni administradores', (select not bool_or(has_table_privilege('anon', 'public.' || x, 'select')) from unnest(array['orders','order_items','order_events','stock_movements','order_attempts','admins']) x)),
  ('sin sesión no se usan las funciones del panel', (select not bool_or(has_function_privilege('anon', p.oid, 'execute')) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('save_products','set_order_status','orders_page','order_stats'))),
  ('una cuenta común no escribe precios ni stock directamente', not has_table_privilege('authenticated', 'public.products', 'insert, update, delete')),
  ('hay exactamente un administrador', (select count(*) = 1 from public.admins)),
  ('73 perfumes, 66 con precio y 7 a consultar', (select count(*) = 73 and count(price_retail) = 66 from public.products)),
  ('ningún stock inventado: todo a confirmar', (select count(stock) = 0 from public.products)),
  ('ningún precio desde 6, oferta, destacado, novedad ni más vendido cargado', (select count(price_advanced) + count(offer_price) = 0 and not bool_or(featured or is_new or bestseller) from public.products)),
  ('los precios conservan los centavos', (select count(*) > 0 from public.products where price_wholesale <> trunc(price_wholesale))),
  ('ninguna foto cargada sin confirmar', (select not bool_or(cardinality(images) > 0 and not photo_real) from public.products)),
  ('depósito de imágenes: 5 MB y solo webp, jpg o png', (select count(*) = 1 from storage.buckets where id = 'imagenes' and file_size_limit = 5242880 and allowed_mime_types @> array['image/webp','image/jpeg','image/png'] and cardinality(allowed_mime_types) = 3)),
  ('solo el administrador escribe en el depósito', (select count(*) = 4 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'muri_admin_%')),
  ('sin pedidos de prueba', (select count(*) = 0 from public.orders)))
select case when bien then 'ok' else 'REVISAR' end as estado, control from t order by bien, control;
