-- MURI Perfumería · esquema, permisos y lógica de negocio
-- La base es la única autoridad sobre precios, escalas y stock: el navegador solo envía slugs y cantidades.

-- ───────── Tablas ─────────
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.categories (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (length(name) between 2 and 60),
  position int not null default 0
);
insert into public.categories values ('arabes','Perfumes árabes',1), ('disenador','Perfumes de diseñador',2);

-- Solo imágenes propias: las de la web o las subidas al depósito 'imagenes'.
create function public.image_ok(u text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(u ~ '^img/[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(webp|png|jpe?g)$' or u ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/imagenes/[A-Za-z0-9_-]+\.(webp|png|jpe?g)$', false)
$$;
create function public.images_ok(l text[]) returns boolean language sql immutable set search_path = '' as $$
  select cardinality(l) <= 8 and not exists (select 1 from unnest(l) u where not public.image_ok(u))
$$;

-- Los importes van en pesos con centavos exactos (numeric): nunca en coma flotante ni redondeados al peso.
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,120}$'),
  import_key text not null unique check (length(import_key) between 2 and 160),
  brand text not null check (length(brand) between 1 and 80 and brand = btrim(brand)),
  name text not null check (length(name) between 1 and 160 and name = btrim(name)),
  category text not null references public.categories(slug) on update cascade,
  gender text check (gender in ('femenino','masculino','unisex')),
  family text check (length(family) <= 80),
  concentration text check (length(concentration) <= 40),
  ml int check (ml between 1 and 1000),
  description text check (length(description) <= 4000),
  notes_top text[] not null default '{}',
  notes_heart text[] not null default '{}',
  notes_base text[] not null default '{}',
  intensity text check (length(intensity) <= 60),
  longevity text check (length(longevity) <= 80),
  occasions text[] not null default '{}',
  price_retail numeric check (price_retail between 1 and 99999999.99 and price_retail = round(price_retail, 2)),
  price_wholesale numeric check (price_wholesale between 1 and 99999999.99 and price_wholesale = round(price_wholesale, 2)),
  price_advanced numeric check (price_advanced between 1 and 99999999.99 and price_advanced = round(price_advanced, 2)),
  offer_price numeric check (offer_price between 1 and 99999999.99 and offer_price = round(offer_price, 2)),
  offer_ok boolean not null default false,   -- el dueño confirmó que la oferta es real y está vigente
  stock int check (stock between 0 and 99999),              -- null = stock todavía no cargado
  active boolean not null default false,
  featured boolean not null default false,
  is_new boolean not null default false,
  bestseller boolean not null default false,
  images text[] not null default '{}' check (public.images_ok(images)),
  photo_real boolean not null default false, -- false = la tienda no muestra las imágenes: falta confirmar que son de este perfume y que hay permiso
  photo_ai boolean not null default false, -- imagen hecha o retocada con IA: la tienda avisa que es ilustrativa
  photo_alt text check (length(photo_alt) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint precios_escalonados check (
    (price_wholesale is null or price_retail >= price_wholesale) and
    (price_advanced is null or coalesce(price_wholesale, price_retail) >= price_advanced) and
    (offer_price is null or (offer_price < price_retail and offer_ok)) and
    (price_retail is not null or (price_wholesale is null and price_advanced is null and offer_price is null)))
);
create index on public.products (category) where active;
create unique index producto_unico on public.products (lower(brand), lower(name), coalesce(ml, 0), lower(coalesce(concentration, '')));

create table public.site_content (
  key text primary key check (key in ('settings','banners','faqs','testimonials','stats','home')),
  value jsonb not null check (length(value::text) < 200000),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  request_key uuid not null unique,          -- evita pedidos duplicados por doble clic o reintento
  status text not null default 'pendiente' check (status in ('pendiente','confirmado','cancelado')),
  customer_name text check (length(customer_name) <= 80),
  delivery text not null check (delivery in ('retiro','moto','envio')),
  place text check (length(place) <= 80),    -- solo localidad o barrio; la dirección se pasa por WhatsApp
  province text check (length(province) <= 40), zip text check (length(zip) <= 8), ship_to text check (ship_to in ('domicilio','sucursal')),   -- lo justo para cotizar
  tier smallint not null check (tier in (1,2,3)),
  units int not null check (units > 0),
  retail_total numeric not null, total numeric not null, savings numeric not null check (savings >= 0),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz, confirmed_by uuid references auth.users(id)
);
create index on public.orders (created_at desc);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),   -- un perfume vendido no se borra: se despublica
  title text not null, qty int not null check (qty > 0),
  retail_price numeric not null, unit_price numeric not null,
  unique (order_id, product_id)
);
create index on public.order_items (product_id);

create table public.stock_movements (          -- historial: toda baja o devolución queda asentada
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  delta int not null, reason text not null, created_at timestamptz not null default now()
);
create index on public.stock_movements (product_id);
create index on public.stock_movements (order_id);

create table public.order_events (              -- historial del pedido: quién lo cambió, cuándo y de qué estado a cuál
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text not null, to_status text not null, by_user uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id);

create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.products for each row execute function public.touch();
create trigger touch before update on public.site_content for each row execute function public.touch();

-- El contenido se muestra en la web pública: se controla también acá, no solo en el panel.
create function public.check_content() returns trigger language plpgsql set search_path = '' as $$
declare v jsonb := new.value;
begin
  if jsonb_typeof(v) <> (case when new.key in ('settings','home') then 'object' else 'array' end) then raise exception 'CONTENIDO_INVALIDO'; end if;
  if new.key = 'settings' and (
    regexp_replace(coalesce(v->>'whatsapp', ''), '\D', '', 'g') !~ '^(549[1-9][0-9]{9})?$' or coalesce(jsonb_typeof(v->'advanced_on'), 'boolean') <> 'boolean' or coalesce(v->>'map_query', '') ~ '\d'
    or coalesce(v->>'instagram_url', '') !~ '^(https://\S+)?$' or coalesce(v->>'mercadolibre_url', '') !~ '^(https://\S+)?$') then raise exception 'CONTENIDO_INVALIDO'; end if;
  if exists (select 1 from jsonb_path_query(v, '$.**.url') u where (u #>> '{}') !~ '^(https://\S+)?$')
    or exists (select 1 from jsonb_path_query(v, '$.**.to') u where (u #>> '{}') !~ '^/([^/\\]|$)')
    or exists (select 1 from (select jsonb_path_query(v, '$.**.image') union all select jsonb_path_query(v, '$.**.image_mobile') union all select jsonb_path_query(v, '$.**.founder_photo') union all select jsonb_path_query(v, '$.**.business_photo')) x(u) where (u #>> '{}') <> '' and not public.image_ok(u #>> '{}'))
    then raise exception 'CONTENIDO_INVALIDO'; end if;
  return new;
end $$;
create trigger revisar before insert or update on public.site_content for each row execute function public.check_content();

create table public.order_attempts (           -- freno contra abuso: huella del origen, se borra a los 10 minutos
  origin text not null, created_at timestamptz not null default now()
);
create index on public.order_attempts (created_at);

-- ───────── Permisos ─────────
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.site_content enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.order_events enable row level security;
alter table public.order_attempts enable row level security;   -- sin políticas: solo la usa create_order

revoke all on public.admins, public.categories, public.products, public.site_content, public.orders, public.order_items, public.stock_movements, public.order_events, public.order_attempts from anon, authenticated;
grant select on public.categories, public.products, public.site_content to anon, authenticated;
grant insert, update, delete on public.categories, public.site_content to authenticated;
-- Productos y pedidos no se escriben directo: solo a través de las funciones de abajo.
grant select on public.orders, public.order_items, public.stock_movements, public.order_events to authenticated;

create policy leer on public.categories for select to anon, authenticated using (true);
create policy leer on public.site_content for select to anon, authenticated using (true);
create policy leer on public.products for select to anon, authenticated using (active or (select public.is_admin()));
create policy admin_ins on public.categories for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd on public.categories for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del on public.categories for delete to authenticated using ((select public.is_admin()));
create policy admin_ins on public.site_content for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd on public.site_content for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del on public.site_content for delete to authenticated using ((select public.is_admin()));
create policy admin_leer on public.orders for select to authenticated using ((select public.is_admin()));
create policy admin_leer on public.order_items for select to authenticated using ((select public.is_admin()));
create policy admin_leer on public.order_events for select to authenticated using ((select public.is_admin()));
create policy admin_leer on public.stock_movements for select to authenticated using ((select public.is_admin()));

-- ───────── Precios ─────────
-- Escala según el TOTAL de perfumes del pedido: 1-2 minorista; desde 3, mayorista, sin tope.
-- El escalón 3 (desde 6) está preparado y apagado: create_order lo usa solo si advanced_on está activado en el contenido y hay precios cargados.
create function public.tier_for(units int) returns int language sql immutable set search_path = '' as $$
  select case when units >= 6 then 3 when units >= 3 then 2 else 1 end
$$;
-- Precio de la escala alcanzada (no acumulativo). Una oferta solo aplica si es más baja que ese precio.
create function public.unit_price(p public.products, tier int) returns numeric language sql immutable set search_path = '' as $$
  select least(p.offer_price, case tier
    when 3 then coalesce(p.price_advanced, p.price_wholesale, p.price_retail)
    when 2 then coalesce(p.price_wholesale, p.price_retail)
    else p.price_retail end)
$$;

-- ───────── Crear pedido (público) ─────────
-- items: [{"slug":"...","qty":1}]. Ignora cualquier precio que mande el navegador; p_expected solo sirve para avisar si cambió.
create function public.create_order(p_items jsonb, p_key uuid, p_expected numeric, p_name text default null, p_delivery text default null, p_place text default null,
  p_province text default null, p_zip text default null, p_ship_to text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_units int; v_lines int; v_found int; v_tier int; v_retail numeric; v_total numeric; v_order public.orders; v_bad text;
  v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 80); v_place text := left(trim(regexp_replace(coalesce(p_place, ''), '\s+', ' ', 'g')), 80);
  v_zip text := upper(regexp_replace(coalesce(p_zip, ''), '\s', '', 'g')); v_ship text := nullif(p_ship_to, '');
  v_provinces constant text[] := array['Ciudad Autónoma de Buenos Aires','Buenos Aires','Catamarca','Chaco','Chubut','Córdoba','Corrientes','Entre Ríos','Formosa','Jujuy','La Pampa','La Rioja','Mendoza','Misiones','Neuquén','Río Negro','Salta','San Juan','San Luis','Santa Cruz','Santa Fe','Santiago del Estero','Tierra del Fuego','Tucumán'];
  v_head jsonb := nullif(current_setting('request.headers', true), '')::jsonb; v_from text;
  v_hidden constant text := '[\u0001-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]';   -- caracteres invisibles que alterarían el mensaje
begin
  v_name := left(trim(regexp_replace(v_name, v_hidden, '', 'g')), 80); v_place := left(trim(regexp_replace(v_place, v_hidden, '', 'g')), 80);
  select * into v_order from public.orders where request_key = p_key;
  if not found then
    if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 60 then raise exception 'PEDIDO_INVALIDO'; end if;
    if exists (select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i) <> 'object' or coalesce(i->>'slug','') = '' or coalesce(i->>'qty','') !~ '^[1-9][0-9]{0,2}$')
      then raise exception 'PEDIDO_INVALIDO'; end if;
    -- mismas reglas que src/lib/checkout.ts
    if length(v_name) < 2 or p_delivery is null or p_delivery not in ('retiro','moto','envio')
      or (p_delivery <> 'retiro' and (length(v_place) < 3 or p_province is null or p_province <> all (v_provinces)))
      or (p_delivery = 'envio' and (v_zip !~ '^([A-Z][0-9]{4}[A-Z]{3}|[0-9]{4})$' or coalesce(v_ship, 'domicilio') not in ('domicilio','sucursal'))) then raise exception 'DATOS_INCOMPLETOS'; end if;
    if not exists (select 1 from public.site_content where key = 'settings' and regexp_replace(coalesce(value->>'whatsapp', ''), '\D', '', 'g') ~ '^549[1-9][0-9]{9}$') then raise exception 'SIN_DESTINATARIO'; end if;
    -- freno contra abuso: 8 pedidos por origen cada 10 minutos y 30 por minuto en total.
    -- El origen solo se toma del encabezado que pone Cloudflare delante de Supabase. x-forwarded-for lo puede inventar cualquiera, así que no se usa.
    perform pg_advisory_xact_lock(7001);
    delete from public.order_attempts where created_at < now() - interval '10 minutes';
    v_from := encode(sha256(convert_to(v_head->>'cf-connecting-ip', 'UTF8')), 'hex');
    if v_from is not null and (select count(*) from public.order_attempts where origin = v_from) >= 8 then raise exception 'DEMASIADOS_PEDIDOS'; end if;
    if (select count(*) from public.orders where created_at > now() - interval '1 minute') >= 30 then raise exception 'DEMASIADOS_PEDIDOS'; end if;

    create temp table if not exists _lineas (slug text primary key, qty int) on commit drop;
    truncate pg_temp._lineas;
    insert into pg_temp._lineas select i->>'slug', sum((i->>'qty')::int) from jsonb_array_elements(p_items) i group by 1;
    select sum(qty), count(*) into v_units, v_lines from pg_temp._lineas;
    select count(*) into v_found from pg_temp._lineas l join public.products p using (slug) where p.active and p.price_retail is not null;
    if v_found <> v_lines then raise exception 'PRODUCTO_NO_DISPONIBLE'; end if;
    select string_agg(p.brand || ' ' || p.name || ' (quedan ' || p.stock || ')', ', ') into v_bad
      from pg_temp._lineas l join public.products p using (slug) where p.stock is not null and p.stock < l.qty;
    if v_bad is not null then raise exception 'SIN_STOCK: %', v_bad; end if;

    v_tier := public.tier_for(v_units);
    if v_tier = 3 and not (exists (select 1 from public.site_content where key = 'settings' and value->'advanced_on' = 'true'::jsonb)
      and exists (select 1 from public.products where active and price_advanced is not null)) then v_tier := 2; end if;   -- tarifa desde 6 apagada: rige el mayorista
    select sum(p.price_retail * l.qty), sum(public.unit_price(p, v_tier) * l.qty) into v_retail, v_total from pg_temp._lineas l join public.products p using (slug);
    if p_expected is distinct from v_total then raise exception 'PRECIO_CAMBIO'; end if;

    insert into public.orders (request_key, customer_name, delivery, place, province, zip, ship_to, tier, units, retail_total, total, savings)
      values (p_key, v_name, p_delivery, case when p_delivery <> 'retiro' then v_place end, case when p_delivery <> 'retiro' then p_province end,
        case when p_delivery = 'envio' then v_zip end, case when p_delivery = 'envio' then v_ship end, v_tier, v_units, v_retail, v_total, v_retail - v_total)
      on conflict (request_key) do nothing returning * into v_order;
    if v_order.id is null then select * into v_order from public.orders where request_key = p_key;
    else
      if v_from is not null then insert into public.order_attempts (origin) values (v_from); end if;
      insert into public.order_items (order_id, product_id, title, qty, retail_price, unit_price)
        select v_order.id, p.id, p.brand || ' ' || p.name, l.qty, p.price_retail, public.unit_price(p, v_tier) from pg_temp._lineas l join public.products p using (slug);
    end if;
  end if;
  return jsonb_build_object('number', v_order.number, 'tier', v_order.tier, 'units', v_order.units, 'total', v_order.total, 'savings', v_order.savings,
    'items', (select jsonb_agg(jsonb_build_object('title', title, 'qty', qty, 'unit_price', unit_price) order by id) from public.order_items where order_id = v_order.id));
end $$;

-- ───────── Cambiar estado (solo administrador) ─────────
-- Cuánto descontó del stock la última confirmación: es lo único que se devuelve al anular.
create function public.taken(p_order uuid, p_product uuid) returns int language sql stable security definer set search_path = '' as $$
  select coalesce((select -delta from public.stock_movements where order_id = p_order and product_id = p_product and reason = 'venta confirmada' order by id desc limit 1), 0)
$$;
revoke all on function public.taken(uuid, uuid) from public, anon, authenticated;
-- Confirmar descuenta stock una sola vez; cancelar una venta confirmada lo devuelve.
-- p_from: el estado que se veía en pantalla. Si otro ya lo cambió, no se pisa.
create function public.set_order_status(p_order uuid, p_from text, p_status text) returns text language plpgsql security definer set search_path = '' as $$
declare v public.orders; v_bad text;
begin
  if not public.is_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('pendiente','confirmado','cancelado') then raise exception 'ESTADO_INVALIDO'; end if;
  select * into v from public.orders where id = p_order for update;      -- bloquea el pedido: dos clics no descuentan dos veces
  if not found then raise exception 'PEDIDO_INEXISTENTE'; end if;
  if v.status = p_status then return v.status; end if;
  if p_from is distinct from v.status then raise exception 'PEDIDO_CAMBIO'; end if;

  -- siempre en el mismo orden: dos pedidos con los mismos perfumes no se traban entre sí
  perform 1 from public.products where id in (select product_id from public.order_items where order_id = p_order) order by id for update;
  if p_status = 'confirmado' then
    select string_agg(i.title || ' (stock ' || p.stock || ', pedido ' || i.qty || ')', ', ')
      into v_bad from public.order_items i join public.products p on p.id = i.product_id where i.order_id = p_order and p.stock < i.qty; -- sin stock cargado (null) no se lleva la cuenta y se puede confirmar
    if v_bad is not null then raise exception 'SIN_STOCK: %', v_bad; end if;
    update public.products p set stock = p.stock - i.qty from public.order_items i where i.order_id = p_order and i.product_id = p.id and p.stock is not null; -- least() ignora los nulos: sin esto, "a confirmar" pasaría a 99999
    insert into public.stock_movements (product_id, order_id, delta, reason) select i.product_id, p_order, case when p.stock is null then 0 else -i.qty end, 'venta confirmada' from public.order_items i join public.products p on p.id = i.product_id where i.order_id = p_order;
  elsif v.status = 'confirmado' then
    update public.products p set stock = least(p.stock + public.taken(p_order, p.id), 99999) from public.order_items i where i.order_id = p_order and i.product_id = p.id and p.stock is not null; -- least() ignora los nulos: sin esto, "a confirmar" pasaría a 99999
    insert into public.stock_movements (product_id, order_id, delta, reason) select i.product_id, p_order, case when p.stock is null then 0 else public.taken(p_order, p.id) end, 'venta anulada'
        from public.order_items i join public.products p on p.id = i.product_id where i.order_id = p_order;
  end if;
  update public.orders set status = p_status, confirmed_at = case when p_status = 'confirmado' then now() end, confirmed_by = case when p_status = 'confirmado' then auth.uid() end where id = p_order;
  insert into public.order_events (order_id, from_status, to_status, by_user) values (p_order, v.status, p_status, auth.uid());
  return p_status;
end $$;

-- ───────── Leer pedidos por páginas (solo administrador) ─────────
-- Busca en todo el historial, no solo en lo que ya está en pantalla. p_before: último número recibido.
create function public.plain(t text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüñç', 'aaaaaeeeeiiiiooooouuuunc')
$$;
create function public.orders_page(p_status text default null, p_q text default null, p_before bigint default null, p_limit int default 50) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_q text := left(trim(regexp_replace(public.plain(p_q), '\s+', ' ', 'g')), 80); v jsonb; v_total bigint;
begin
  if not public.is_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  with f as materialized (
    select o.* from public.orders o where (p_status is null or o.status = p_status)
      and (v_q = '' or o.number::text = v_q or strpos(public.plain(o.customer_name || ' ' || coalesce(o.place, '') || ' ' || coalesce(o.province, '')), v_q) > 0
        or exists (select 1 from public.order_items i where i.order_id = o.id and strpos(public.plain(i.title), v_q) > 0))),
  page as (select * from f where p_before is null or number < p_before order by number desc limit least(greatest(coalesce(p_limit, 50), 1), 100))
  select (select count(*) from f), coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number, 'status', p.status, 'customer_name', p.customer_name, 'delivery', p.delivery, 'place', p.place, 'province', p.province, 'zip', p.zip, 'ship_to', p.ship_to, 'tier', p.tier, 'units', p.units,
      'retail_total', p.retail_total, 'total', p.total, 'savings', p.savings, 'created_at', p.created_at, 'confirmed_at', p.confirmed_at,
      'items', (select jsonb_agg(jsonb_build_object('title', i.title, 'qty', i.qty, 'unit_price', i.unit_price, 'retail_price', i.retail_price, 'slug', pr.slug) order by i.id) from public.order_items i join public.products pr on pr.id = i.product_id where i.order_id = p.id),
      'events', (select coalesce(jsonb_agg(jsonb_build_object('from', e.from_status, 'to', e.to_status, 'at', e.created_at) order by e.id), '[]') from public.order_events e where e.order_id = p.id)) order by p.number desc), '[]')
    into v_total, v from page p;
  return jsonb_build_object('total', v_total, 'rows', v);
end $$;
create function public.order_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  return (select jsonb_build_object('all', count(*), 'pending', count(*) filter (where status = 'pendiente'), 'confirmed', count(*) filter (where status = 'confirmado'), 'sold', coalesce(sum(total) filter (where status = 'confirmado'), 0)) from public.orders);
end $$;

-- ───────── Guardar productos (solo administrador) ─────────
-- Alta, edición, importación y baja en una sola operación: se aplica todo o nada.
-- Cada cambio trae solo los campos tocados ("set") y el valor que se veía ("was"). Si ese campo cambió, por ejemplo por una venta, se rechaza.
create function public.save_products(p_items jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare i jsonb; v public.products; n public.products; v_set jsonb; v_count int := 0;
  v_fields constant text[] := array['brand','name','category','gender','family','concentration','ml','description','notes_top','notes_heart','notes_base','intensity','longevity','occasions','price_retail','price_wholesale','price_advanced','offer_price','offer_ok','stock','active','featured','is_new','bestseller','images','photo_real','photo_ai','photo_alt'];
begin
  if not public.is_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 3000 then raise exception 'PRODUCTO_INVALIDO'; end if;
  if (select count(*) <> count(distinct x->>'slug') from jsonb_array_elements(p_items) x) then raise exception 'PRODUCTO_REPETIDO'; end if;
  perform 1 from public.products where slug in (select x->>'slug' from jsonb_array_elements(p_items) x) order by id for update;
  for i in select x from jsonb_array_elements(p_items) x loop
    v_set := coalesce(i->'set', '{}');
    if jsonb_typeof(v_set) <> 'object' or exists (select 1 from jsonb_object_keys(v_set) k where k <> all (v_fields)) then raise exception 'PRODUCTO_INVALIDO'; end if;
    begin
      if coalesce((i->>'isNew')::boolean, false) then
        insert into public.products select r.* from jsonb_populate_record(null::public.products,
          '{"notes_top":[],"notes_heart":[],"notes_base":[],"occasions":[],"images":[],"offer_ok":false,"active":false,"featured":false,"is_new":false,"bestseller":false,"photo_real":false,"photo_ai":false}'::jsonb || v_set
          || jsonb_build_object('id', gen_random_uuid(), 'slug', i->>'slug', 'import_key', coalesce(i->>'import_key', i->>'slug'), 'created_at', now(), 'updated_at', now())) r returning * into n;
        if n.stock is not null then insert into public.stock_movements (product_id, delta, reason) values (n.id, n.stock, 'alta'); end if;
      else
        select * into v from public.products where slug = i->>'slug'; if not found then raise exception 'PRODUCTO_INEXISTENTE'; end if;
        if coalesce((i->>'remove')::boolean, false) then
          if exists (select 1 from public.order_items where product_id = v.id) then raise exception 'TIENE_HISTORIAL: %', v.brand || ' ' || v.name; end if;
          -- al deshacer una importación, solo se quita si nadie lo editó después
          if exists (select 1 from jsonb_object_keys(coalesce(i->'was', '{}')) k where to_jsonb(v)->k is distinct from i->'was'->k) then raise exception 'CAMBIO_MIENTRAS: %', v.brand || ' ' || v.name; end if;
          delete from public.products where id = v.id;
        else
          if exists (select 1 from jsonb_object_keys(v_set) k where to_jsonb(v)->k is distinct from coalesce(i->'was'->k, 'null')) then raise exception 'CAMBIO_MIENTRAS: %', v.brand || ' ' || v.name; end if;
          n := jsonb_populate_record(v, v_set);
          update public.products set (brand, name, category, gender, family, concentration, ml, description, notes_top, notes_heart, notes_base, intensity, longevity, occasions, price_retail, price_wholesale, price_advanced, offer_price, offer_ok, stock, active, featured, is_new, bestseller, images, photo_real, photo_ai, photo_alt)
            = (n.brand, n.name, n.category, n.gender, n.family, n.concentration, n.ml, n.description, n.notes_top, n.notes_heart, n.notes_base, n.intensity, n.longevity, n.occasions, n.price_retail, n.price_wholesale, n.price_advanced, n.offer_price, n.offer_ok, n.stock, n.active, n.featured, n.is_new, n.bestseller, n.images, n.photo_real, n.photo_ai, n.photo_alt) where id = v.id;
          if n.stock is distinct from v.stock then insert into public.stock_movements (product_id, delta, reason) values (v.id, coalesce(n.stock, 0) - coalesce(v.stock, 0), case when n.stock is null then 'stock sin cargar' when v.stock is null then 'carga de stock' else 'ajuste del panel' end); end if;
        end if;
      end if;
    exception when unique_violation then raise exception 'PRODUCTO_DUPLICADO: %', coalesce(v_set->>'brand', v.brand) || ' ' || coalesce(v_set->>'name', v.name);
    end;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.create_order(jsonb, uuid, numeric, text, text, text, text, text, text), public.set_order_status(uuid, text, text), public.save_products(jsonb), public.orders_page(text, text, bigint, int), public.order_stats(), public.plain(text), public.touch(), public.check_content(), public.image_ok(text), public.images_ok(text[]), public.unit_price(public.products, int), public.tier_for(int) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, uuid, numeric, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.set_order_status(uuid, text, text), public.save_products(jsonb), public.orders_page(text, text, bigint, int), public.order_stats(), public.image_ok(text) to authenticated;

-- ───────── Imágenes ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('imagenes', 'imagenes', true, 5242880, array['image/webp','image/jpeg','image/png']) on conflict (id) do nothing;
create policy muri_admin_ins on storage.objects for insert to authenticated with check (bucket_id = 'imagenes' and name ~ '^[A-Za-z0-9_-]+\.(webp|png|jpe?g)$' and (select public.is_admin()));
create policy muri_admin_upd on storage.objects for update to authenticated using (bucket_id = 'imagenes' and (select public.is_admin())) with check (bucket_id = 'imagenes' and name ~ '^[A-Za-z0-9_-]+\.(webp|png|jpe?g)$' and (select public.is_admin()));
create policy muri_admin_del on storage.objects for delete to authenticated using (bucket_id = 'imagenes' and (select public.is_admin()));
create policy muri_admin_sel on storage.objects for select to authenticated using (bucket_id = 'imagenes' and (select public.is_admin()));
