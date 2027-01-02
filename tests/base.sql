create function pg_temp.falla(q text, msg text) returns text language plpgsql as $$ begin begin execute q; exception when others then
  if sqlerrm like '%'||msg||'%' then return 'ok rechaza: '||msg; end if; raise exception 'error inesperado: % (esperaba %)', sqlerrm, msg; end; raise exception 'debía fallar: %', q; end $$;
create function pg_temp.igual(a anyelement, b anyelement, n text) returns text language plpgsql as $$ begin if a is distinct from b then raise exception '%: % <> %', n, a, b; end if; return 'ok '||n; end $$;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'); insert into admins values ('00000000-0000-0000-0000-000000000001');
update products set price_advanced=50400, stock=5 where slug='lattafa-khamrah';
delete from site_content where key='settings';
set role anon;
select pg_temp.igual((select count(*)::int from products), 73, 'catálogo público');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'retiro')$$, 'SIN_DESTINATARIO');
reset role; insert into site_content values ('settings', '{"whatsapp":"+54 9 11 0000-0000"}');
select pg_temp.falla(format($$update site_content set value='{"whatsapp":"%s"}' where key='settings'$$, n), 'CONTENIDO_INVALIDO') from unnest(array['541100000000','1100000000','549110000000000','15551234567']) n;
select pg_temp.falla($$update site_content set value='{"whatsapp":"5491100000000","advanced_on":"true"}' where key='settings'$$, 'CONTENIDO_INVALIDO'); set role anon;
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000)$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, ' a ', 'retiro')$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'coordinar')$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'envio', '  ')$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'moto', 'Lanús')$$, 'DATOS_INCOMPLETOS');
-- lo que falta para cotizar: provincia conocida, código postal y preferencia válida
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'envio', 'Rosario', 'Santa Fe', '20')$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'envio', 'Rosario', 'Narnia', '2000')$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'envio', 'Rosario', 'Santa Fe', '2000', 'dron')$$, 'DATOS_INCOMPLETOS');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'dia', 'Lanús', 'Buenos Aires')$$, 'DATOS_INCOMPLETOS');
select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'envio', 'Rosario', 'Santa Fe', ' s2000 abc', 'sucursal');
reset role; select pg_temp.igual((select concat_ws('|', place, province, zip, ship_to) from orders order by number desc limit 1), 'Rosario|Santa Fe|S2000ABC|sucursal', 'el envío nacional guarda solo lo necesario para cotizar'); set role anon;
select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, E' Ana\n  Paz ', 'moto', ' Lanús  Este ', 'Buenos Aires', '9999')->>'units'), '1', 'pedido con motomensajería');
reset role; select pg_temp.igual((select concat_ws('|', customer_name, delivery, place, province, zip) from orders order by number desc limit 1), 'Ana Paz|moto|Lanús Este|Buenos Aires', 'guarda los datos mínimos, prolijos'); set role anon;
select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'retiro')->>'tier'), '1', 'escala minorista');
select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":1},{"slug":"lattafa-yara-moi","qty":1},{"slug":"lattafa-honor-glory","qty":1}]', gen_random_uuid(), 53550+49087.50+45740.63, 'Ana', 'retiro')->>'savings')::numeric::text, trim_scale(63000+57750+(select price_retail from products where slug='lattafa-honor-glory')-53550-49087.50-45740.63)::text, 'mezcla de 3 = mayorista, con centavos exactos');
-- 6, 11, 12 y más: siempre el mayorista, aunque haya un precio desde 6 cargado, mientras el escalón esté apagado
reset role; update products set price_advanced=40000 where slug='lattafa-yara-moi'; set role anon;
select pg_temp.igual((select o->>'tier'||'|'||trim_scale((o->>'total')::numeric) from (select create_order(jsonb_build_array(jsonb_build_object('slug','lattafa-yara-moi','qty',n)), gen_random_uuid(), 49087.50*n, 'Ana', 'retiro') o) x), '2|'||trim_scale(49087.50*n), n||' unidades a precio mayorista') from unnest(array[3,6,11,12,40]) n;
reset role; delete from orders where units in (6,11,12,40); set role anon;
select pg_temp.igual((create_order('[{"slug":"lattafa-yara-moi","qty":2}]', gen_random_uuid(), 57750*2, 'Ana', 'retiro')->>'savings')::numeric, 0::numeric, '2 unidades: minorista, sin ahorro');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-yara-moi","qty":3}]', gen_random_uuid(), 147262, 'Ana', 'retiro')$$, 'PRECIO_CAMBIO');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":2},{"slug":"lattafa-yara-moi","qty":4}]', gen_random_uuid(), 50400*2+49087.50*4, 'Ana', 'retiro')$$, 'PRECIO_CAMBIO');
reset role; update products set price_advanced=null; update site_content set value=value||'{"advanced_on":true}' where key='settings'; set role anon;
select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":3},{"slug":"lattafa-yara-moi","qty":4}]', gen_random_uuid(), 53550*3+49087.50*4, 'Ana', 'retiro')->>'tier'), '2', 'activado pero sin ningún precio cargado, 7 unidades van a mayorista');
reset role; update products set price_advanced=50400 where slug='lattafa-khamrah'; set role anon;
select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":2},{"slug":"lattafa-yara-moi","qty":4}]', 'aaaaaaaa-0000-0000-0000-000000000001', 50400*2+49087.50*4, 'Ana', 'retiro')->>'tier'), '3', 'con el escalón activado, 6 = avanzado (el que no tiene ese precio usa el mayorista)');
select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":2}]', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'Ana', 'retiro')->>'units'), '6', 'clave repetida devuelve el mismo pedido');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1,"price":1}]', gen_random_uuid(), 1, 'Ana', 'retiro')$$, 'PRECIO_CAMBIO');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":6}]', gen_random_uuid(), 1, 'Ana', 'retiro')$$, 'SIN_STOCK');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":-3}]', gen_random_uuid(), 1, 'Ana', 'retiro')$$, 'PEDIDO_INVALIDO');
select pg_temp.falla($$select create_order('[{"slug":"x''; drop table products;--","qty":1}]', gen_random_uuid(), 1, 'Ana', 'retiro')$$, 'PRODUCTO_NO_DISPONIBLE');
select pg_temp.falla($$select create_order('[{"slug":"rayhaan-obsidian","qty":1}]', gen_random_uuid(), 1, 'Ana', 'retiro')$$, 'PRODUCTO_NO_DISPONIBLE');
select pg_temp.falla('select * from orders', 'permission denied'); select pg_temp.falla('update products set price_retail=1', 'permission denied');
select pg_temp.falla($$select set_order_status(gen_random_uuid(),'pendiente','confirmado')$$, 'permission denied');
reset role; set role authenticated; set request.uid='00000000-0000-0000-0000-000000000002';
select pg_temp.igual((select count(*)::int from orders), 0, 'usuario no admin no ve pedidos');
select pg_temp.falla('update products set price_retail=1', 'permission denied');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"price_retail":63000},"set":{"price_retail":1}}]')$$, 'NO_AUTORIZADO');
select pg_temp.falla($$insert into admins values ('00000000-0000-0000-0000-000000000002')$$, 'permission denied');
select pg_temp.falla($$select set_order_status(gen_random_uuid(),'pendiente','confirmado')$$, 'NO_AUTORIZADO');
set request.uid='00000000-0000-0000-0000-000000000001';
-- sin stock cargado se confirma igual, no se inventan unidades y anular no suma lo que no se descontó
select set_order_status((select id from orders where units=6),'pendiente','confirmado'); select pg_temp.igual((select stock from products where slug='lattafa-yara-moi'), null::int, 'sin stock cargado se confirma y sigue sin dato');
select save_products('[{"slug":"lattafa-yara-moi","was":{"stock":null},"set":{"stock":4}}]'); select set_order_status((select id from orders where units=6),'confirmado','pendiente'); select pg_temp.igual((select stock from products where slug='lattafa-yara-moi'), 4, 'anular no suma lo que no se descontó'); select pg_temp.igual((select stock from products where slug='lattafa-khamrah'), 5, 'y devuelve lo que sí');
select set_order_status((select id from orders where units=6),'pendiente','confirmado'), set_order_status((select id from orders where units=6),'pendiente','confirmado');
select pg_temp.igual((select stock from products where slug='lattafa-khamrah'), 3, 'descuenta una vez'); select pg_temp.igual((select stock from products where slug='lattafa-yara-moi'), 0, 'stock a cero');
select set_order_status((select id from orders where units=6),'confirmado','cancelado'); select pg_temp.igual((select stock from products where slug='lattafa-khamrah'), 5, 'anular devuelve stock');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"price_wholesale":53550},"set":{"price_wholesale":999999}}]')$$, 'precios_escalonados');
select pg_temp.falla($$update orders set total=1$$, 'permission denied');
-- ───────── Panel: guardar productos ─────────
select pg_temp.falla($$update products set price_retail=1$$, 'permission denied');   -- ni siquiera el administrador escribe directo
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"stock":99},"set":{"stock":7}}]')$$, 'CAMBIO_MIENTRAS');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"stock":5},"set":{"stock":-1}}]')$$, 'stock_check');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"price_advanced":50400},"set":{"price_advanced":0}}]')$$, 'price_advanced_check');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"price_retail":63000},"set":{"price_retail":63000.555}}]')$$, 'price_retail_check');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"offer_price":null},"set":{"offer_price":60000}}]')$$, 'precios_escalonados');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","set":{"id":"00000000-0000-0000-0000-000000000009"}}]')$$, 'PRODUCTO_INVALIDO');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","set":{"import_key":"otro"}}]')$$, 'PRODUCTO_INVALIDO');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"images":[]},"set":{"images":["https://malo.example/x.png"]}}]')$$, 'images_check');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"images":[]},"set":{"images":["javascript:alert(1)"]}}]')$$, 'images_check');
select pg_temp.falla(format($$select save_products('[{"slug":"otra-khamrah","isNew":true,"set":%s}]')$$, jsonb_build_object('brand', upper(brand), 'name', lower(name), 'category', category, 'ml', ml, 'concentration', concentration)), 'PRODUCTO_DUPLICADO') from products where slug='lattafa-khamrah';
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","isNew":true,"set":{"brand":"X","name":"Y","category":"arabes"}}]')$$, 'PRODUCTO_DUPLICADO');
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","remove":true}]')$$, 'TIENE_HISTORIAL');
-- todo o nada: la segunda fila es inválida y la primera no queda aplicada
select pg_temp.falla($$select save_products('[{"slug":"lattafa-khamrah","was":{"stock":5},"set":{"stock":9}},{"slug":"no-existe","was":{},"set":{"stock":1}}]')$$, 'PRODUCTO_INEXISTENTE');
select pg_temp.igual((select stock from products where slug='lattafa-khamrah'), 5, 'una fila mala no aplica ninguna');
select save_products('[{"slug":"prueba-uno","isNew":true,"set":{"brand":"Prueba","name":"Uno''; drop table orders;--","category":"arabes","stock":0}}]');
select pg_temp.igual((select active::text||stock from products where slug='prueba-uno'), 'false0', 'el alta queda sin publicar y con 0 explícito; el texto no se ejecuta');
select pg_temp.igual((select delta||reason from stock_movements m join products p on p.id=m.product_id where p.slug='prueba-uno'), '0alta', 'el alta deja asiento');
select save_products('[{"slug":"prueba-uno","was":{"stock":0},"set":{"stock":null}}]'); select pg_temp.igual((select stock from products where slug='prueba-uno'), null::int, '0 y sin dato se distinguen');
select pg_temp.falla($$select save_products('[{"slug":"prueba-uno","remove":true,"was":{"stock":7}}]')$$, 'CAMBIO_MIENTRAS');
-- centavos: se guardan exactos y 49087.5 no choca con 49087.50
select save_products('[{"slug":"lattafa-yara-moi","was":{"price_wholesale":49087.5},"set":{"price_wholesale":49087.55,"photo_alt":"Frasco y caja"}}]'), save_products('[{"slug":"lattafa-yara-moi","was":{"price_wholesale":49087.55},"set":{"price_wholesale":49087.50}}]');
select pg_temp.igual((select price_wholesale::text||photo_alt from products where slug='lattafa-yara-moi'), '49087.50Frasco y caja', 'centavos y descripción de la foto se guardan exactos');
select save_products('[{"slug":"lattafa-yara-moi","was":{"photo_ai":false},"set":{"photo_ai":true}}]');
select pg_temp.igual((select photo_ai::text from products where slug='lattafa-yara-moi'), 'true', 'el aviso de imagen ilustrativa se guarda');
select pg_temp.falla($$select save_products(jsonb_build_array(jsonb_build_object('slug','lattafa-yara-moi','set',jsonb_build_object('photo_alt',repeat('x',161)))))$$, 'CAMBIO_MIENTRAS');
select pg_temp.falla($$select save_products(jsonb_build_array(jsonb_build_object('slug','lattafa-yara-moi','was','{"photo_alt":"Frasco y caja"}'::jsonb,'set',jsonb_build_object('photo_alt',repeat('x',161)))))$$, 'photo_alt_check');
-- estado: no se pisa lo que cambió otra pantalla
select pg_temp.falla($$select set_order_status((select id from orders where units=6),'confirmado','pendiente')$$, 'PEDIDO_CAMBIO');
select pg_temp.falla($$select set_order_status((select id from orders where units=6),'cancelado','enviado')$$, 'ESTADO_INVALIDO');
select pg_temp.igual((select sum(delta)::int from stock_movements m join orders o on o.id=m.order_id where o.units=6), 0, 'venta y anulación se compensan en el historial');
-- historial, páginas y reversión con el stock cambiado en el medio
select pg_temp.igual((select string_agg(from_status||'>'||to_status, ' ' order by e.id) from order_events e join orders o on o.id=e.order_id where o.units=6), 'pendiente>confirmado confirmado>pendiente pendiente>confirmado confirmado>cancelado', 'cada cambio de estado queda registrado');
select pg_temp.igual((select (orders_page()->>'total')::int), (select count(*)::int from orders), 'la página informa el total real');
select pg_temp.igual((select jsonb_array_length(orders_page(null, null, null, 1)->'rows')), 1, 'respeta el tamaño de página');
select pg_temp.igual((select (orders_page('cancelado', 'KHÁMRAH')->>'total')::int >= 1), true, 'busca sin acentos ni mayúsculas en los perfumes');
select pg_temp.igual((select (orders_page(null, '%')->>'total')::int), 0, 'los comodines se buscan como texto');
select pg_temp.igual((select (orders_page(null, 'x'' or 1=1--')->>'total')::int), 0, 'la búsqueda no ejecuta SQL');
-- despublicar: no se compra y el pedido viejo no cambia
select save_products('[{"slug":"lattafa-yara-moi","was":{"active":true,"price_retail":57750,"name":"Yara Moi"},"set":{"active":false,"price_retail":60000,"name":"Yara Moi Nuevo"}}]');
select pg_temp.igual((select title||'|'||retail_price||'|'||unit_price from order_items i join orders o on o.id=i.order_id where o.units=6 and title like '%Yara%'), 'Lattafa Yara Moi|57750|49087.5', 'el pedido conserva nombre y precios');
-- contenido público
select pg_temp.falla($$insert into site_content values ('banners','[{"title":"x","image":"img/a.webp","buttons":[{"label":"x","to":"javascript:alert(1)"}]}]')$$, 'CONTENIDO_INVALIDO');
select pg_temp.falla($$insert into site_content values ('home','{"media":[{"image":"img/a.webp","url":"javascript:alert(1)"}]}')$$, 'CONTENIDO_INVALIDO');
select pg_temp.falla($$insert into site_content values ('testimonials','[{"image":"https://malo.example/x.png"}]')$$, 'CONTENIDO_INVALIDO');
select pg_temp.falla($$update site_content set value='{"whatsapp":"123"}' where key='settings'$$, 'CONTENIDO_INVALIDO');
select pg_temp.falla($$update site_content set value='{"map_query":"Calle 123"}' where key='settings'$$, 'CONTENIDO_INVALIDO');
select pg_temp.falla($$select * from order_attempts$$, 'permission denied'); select pg_temp.falla($$select * from admins$$, 'permission denied');
-- ───────── Ataques sin sesión ─────────
reset role; reset request.uid; set role anon;
select pg_temp.igual((select count(*)::int from products where slug in ('lattafa-yara-moi','prueba-uno')), 0, 'lo despublicado no se ve');
select pg_temp.falla($$select create_order('[{"slug":"lattafa-yara-moi","qty":1}]', gen_random_uuid(), 60000, 'Ana', 'retiro')$$, 'PRODUCTO_NO_DISPONIBLE');
select pg_temp.falla('select customer_name from '||t, 'permission denied') from unnest(array['orders']) t; select pg_temp.falla('select * from '||t, 'permission denied') from unnest(array['order_items','stock_movements','order_attempts','admins']) t;
select pg_temp.falla(q, 'permission denied') from unnest(array['insert into products(slug) values (''x'')','delete from products','insert into site_content values (''faqs'',''[]'')','update categories set name=''x''','delete from orders','truncate products','insert into admins values (gen_random_uuid())',
  $$select save_products('[]')$$,$$select orders_page()$$,$$select order_stats()$$,$$select * from order_events$$,$$select set_order_status(gen_random_uuid(),'pendiente','confirmado')$$]) q;
-- freno por origen
set request.headers='{"cf-connecting-ip":"203.0.113.7"}';
select count(create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'retiro')) from generate_series(1,8);
select pg_temp.falla($$select create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'retiro')$$, 'DEMASIADOS_PEDIDOS');
select pg_temp.falla($$select set_config('request.headers','{"cf-connecting-ip":"203.0.113.7","x-forwarded-for":"198.51.100.9"}',true), create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, 'Ana', 'retiro')$$, 'DEMASIADOS_PEDIDOS');
set request.headers='{"cf-connecting-ip":"203.0.113.8"}'; select pg_temp.igual((create_order('[{"slug":"lattafa-khamrah","qty":1}]', gen_random_uuid(), 63000, E'Ana\u202e\u200b Paz', 'retiro')->>'units'), '1', 'otro origen sigue pudiendo pedir');
reset role; select pg_temp.igual((select customer_name from orders order by number desc limit 1), 'Ana Paz', 'quita caracteres invisibles'); select pg_temp.igual((select count(*)::int from order_attempts where origin like '%203.0%'), 0, 'no guarda la dirección de origen a la vista');
-- fotos: solo el administrador sube o borra, solo en el depósito de MURI y con nombres simples
grant usage on schema storage to anon, authenticated; grant select, insert, update, delete on storage.objects to anon, authenticated;
set role anon; select pg_temp.falla($$insert into storage.objects values (gen_random_uuid(),'imagenes','a.webp')$$, 'row-level security');
set role authenticated; set request.uid='00000000-0000-0000-0000-000000000002'; select pg_temp.falla($$insert into storage.objects values (gen_random_uuid(),'imagenes','a.webp')$$, 'row-level security');
set request.uid='00000000-0000-0000-0000-000000000001'; select pg_temp.falla(format($$insert into storage.objects values (gen_random_uuid(),'%s','%s')$$, b, n), 'row-level security') from (values ('otro','a.webp'),('imagenes','a.svg'),('imagenes','../a.webp'),('imagenes','a.html')) x(b,n);
insert into storage.objects values (gen_random_uuid(),'imagenes','a-1.webp'); select pg_temp.falla($$update storage.objects set name='x.svg'$$, 'row-level security'); reset role; reset request.uid; set role anon; delete from storage.objects; reset role;
select pg_temp.igual((select count(*)::int from storage.objects), 1, 'sin sesión no se borra una foto');
select pg_temp.igual((select file_size_limit||array_to_string(allowed_mime_types,',') from storage.buckets where id='imagenes'), '5242880image/webp,image/jpeg,image/png', 'depósito: 5 MB y solo imágenes');
-- toda tabla con datos tiene control por fila
select pg_temp.igual((select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity), 0, 'RLS en todas las tablas');
select pg_temp.igual((select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and not coalesce(p.proconfig::text,'') like '%search_path%'), 0, 'funciones con privilegios sin search_path abierto');
select pg_temp.igual((select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')), 'create_order,is_admin', 'sin sesión solo se puede pedir');
