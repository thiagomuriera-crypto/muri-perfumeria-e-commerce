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

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,120}$'),
  import_key text not null unique check (length(import_key) between 2 and 160),
  brand text not null check (length(brand) between 1 and 80),
  name text not null check (length(name) between 1 and 160),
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
  price_retail int check (price_retail > 0),
  price_wholesale int check (price_wholesale > 0),
  price_advanced int check (price_advanced > 0),
  offer_price int check (offer_price > 0),
  stock int check (stock >= 0),              -- null = stock todavía no cargado
  active boolean not null default true,
  featured boolean not null default false,
  is_new boolean not null default false,
  bestseller boolean not null default false,
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint precios_escalonados check (
    (price_wholesale is null or price_retail >= price_wholesale) and
    (price_advanced is null or coalesce(price_wholesale, price_retail) >= price_advanced) and
    (offer_price is null or offer_price < price_retail))
);
create index on public.products (category) where active;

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
  delivery text not null check (delivery in ('envio','retiro','dia')),
  place text check (length(place) <= 80),    -- solo localidad o barrio; la dirección se pasa por WhatsApp
  tier smallint not null check (tier in (1,2,3)),
  units int not null check (units > 0),
  retail_total int not null, total int not null, savings int not null,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz, confirmed_by uuid references auth.users(id)
);
create index on public.orders (created_at desc);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  title text not null, qty int not null check (qty > 0),
  retail_price int not null, unit_price int not null,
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

create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.products for each row execute function public.touch();
create trigger touch before update on public.site_content for each row execute function public.touch();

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

revoke all on public.admins, public.categories, public.products, public.site_content, public.orders, public.order_items, public.stock_movements from anon, authenticated;
grant select on public.categories, public.products, public.site_content to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.site_content to authenticated;
-- Los pedidos no se escriben directo: solo a través de las funciones de abajo.
grant select on public.orders, public.order_items, public.stock_movements to authenticated;

create policy leer on public.categories for select to anon, authenticated using (true);
create policy leer on public.site_content for select to anon, authenticated using (true);
create policy leer on public.products for select to anon, authenticated using (active or (select public.is_admin()));
create policy admin_ins on public.categories for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd on public.categories for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del on public.categories for delete to authenticated using ((select public.is_admin()));
create policy admin_ins on public.products for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd on public.products for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del on public.products for delete to authenticated using ((select public.is_admin()));
create policy admin_ins on public.site_content for insert to authenticated with check ((select public.is_admin()));
create policy admin_upd on public.site_content for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_del on public.site_content for delete to authenticated using ((select public.is_admin()));
create policy admin_leer on public.orders for select to authenticated using ((select public.is_admin()));
create policy admin_leer on public.order_items for select to authenticated using ((select public.is_admin()));
create policy admin_leer on public.stock_movements for select to authenticated using ((select public.is_admin()));

-- ───────── Precios ─────────
-- Escala según el TOTAL de perfumes del pedido: 1-2 minorista, 3-5 mayorista, 6+ mayorista avanzado.
create function public.tier_for(units int) returns int language sql immutable set search_path = '' as $$
  select case when units >= 6 then 3 when units >= 3 then 2 else 1 end
$$;
-- Precio de la escala alcanzada (no acumulativo). Una oferta solo aplica si es más baja que ese precio.
create function public.unit_price(p public.products, tier int) returns int language sql immutable set search_path = '' as $$
  select least(p.offer_price, case tier
    when 3 then coalesce(p.price_advanced, p.price_wholesale, p.price_retail)
    when 2 then coalesce(p.price_wholesale, p.price_retail)
    else p.price_retail end)
$$;

-- ───────── Crear pedido (público) ─────────
-- items: [{"slug":"...","qty":1}]. Ignora cualquier precio que mande el navegador; p_expected solo sirve para avisar si cambió.
create function public.create_order(p_items jsonb, p_key uuid, p_expected int, p_name text default null, p_delivery text default null, p_place text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_units int; v_lines int; v_found int; v_tier int; v_retail int; v_total int; v_order public.orders; v_bad text;
  v_name text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 80); v_place text := left(trim(regexp_replace(coalesce(p_place, ''), '\s+', ' ', 'g')), 80);
begin
  select * into v_order from public.orders where request_key = p_key;
  if not found then
    if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 60 then raise exception 'PEDIDO_INVALIDO'; end if;
    if exists (select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i) <> 'object' or coalesce(i->>'slug','') = '' or coalesce(i->>'qty','') !~ '^[1-9][0-9]{0,2}$')
      then raise exception 'PEDIDO_INVALIDO'; end if;
    -- mismas reglas que src/lib/checkout.ts
    if length(v_name) < 2 or p_delivery is null or p_delivery not in ('envio','retiro','dia') or (p_delivery <> 'retiro' and length(v_place) < 3) then raise exception 'DATOS_INCOMPLETOS'; end if;
    if not exists (select 1 from public.site_content where key = 'settings' and length(regexp_replace(coalesce(value->>'whatsapp', ''), '\D', '', 'g')) between 10 and 15) then raise exception 'SIN_DESTINATARIO'; end if;
    -- freno simple contra abuso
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
    select sum(p.price_retail * l.qty), sum(public.unit_price(p, v_tier) * l.qty) into v_retail, v_total from pg_temp._lineas l join public.products p using (slug);
    if p_expected is distinct from v_total then raise exception 'PRECIO_CAMBIO'; end if;

    insert into public.orders (request_key, customer_name, delivery, place, tier, units, retail_total, total, savings)
      values (p_key, v_name, p_delivery, case when p_delivery <> 'retiro' then v_place end, v_tier, v_units, v_retail, v_total, v_retail - v_total)
      on conflict (request_key) do nothing returning * into v_order;
    if v_order.id is null then select * into v_order from public.orders where request_key = p_key;
    else
      insert into public.order_items (order_id, product_id, title, qty, retail_price, unit_price)
        select v_order.id, p.id, p.brand || ' ' || p.name, l.qty, p.price_retail, public.unit_price(p, v_tier) from pg_temp._lineas l join public.products p using (slug);
    end if;
  end if;
  return jsonb_build_object('number', v_order.number, 'tier', v_order.tier, 'units', v_order.units, 'total', v_order.total, 'savings', v_order.savings,
    'items', (select jsonb_agg(jsonb_build_object('title', title, 'qty', qty, 'unit_price', unit_price) order by id) from public.order_items where order_id = v_order.id));
end $$;

-- ───────── Cambiar estado (solo administrador) ─────────
-- Confirmar descuenta stock una sola vez; cancelar una venta confirmada lo devuelve.
create function public.set_order_status(p_order uuid, p_status text) returns text language plpgsql security definer set search_path = '' as $$
declare v public.orders; v_bad text;
begin
  if not public.is_admin() then raise exception 'NO_AUTORIZADO' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('pendiente','confirmado','cancelado') then raise exception 'ESTADO_INVALIDO'; end if;
  select * into v from public.orders where id = p_order for update;      -- bloquea el pedido: dos clics no descuentan dos veces
  if not found then raise exception 'PEDIDO_INEXISTENTE'; end if;
  if v.status = p_status then return v.status; end if;

  if p_status = 'confirmado' then
    perform 1 from public.products where id in (select product_id from public.order_items where order_id = p_order) order by id for update;
    select string_agg(i.title || case when p.id is null then ' (eliminado del catálogo)' when p.stock is null then ' (stock sin cargar)' else ' (stock ' || p.stock || ', pedido ' || i.qty || ')' end, ', ')
      into v_bad from public.order_items i left join public.products p on p.id = i.product_id where i.order_id = p_order and (p.stock is null or p.stock < i.qty);
    if v_bad is not null then raise exception 'SIN_STOCK: %', v_bad; end if;
    update public.products p set stock = p.stock - i.qty from public.order_items i where i.order_id = p_order and i.product_id = p.id;
    insert into public.stock_movements (product_id, order_id, delta, reason) select product_id, p_order, -qty, 'venta confirmada' from public.order_items where order_id = p_order;
  elsif v.status = 'confirmado' then
    update public.products p set stock = coalesce(p.stock, 0) + i.qty from public.order_items i where i.order_id = p_order and i.product_id = p.id;
    insert into public.stock_movements (product_id, order_id, delta, reason) select product_id, p_order, qty, 'venta anulada' from public.order_items where order_id = p_order and product_id is not null;
  end if;
  update public.orders set status = p_status, confirmed_at = case when p_status = 'confirmado' then now() end, confirmed_by = case when p_status = 'confirmado' then auth.uid() end where id = p_order;
  return p_status;
end $$;

revoke all on function public.create_order(jsonb, uuid, int, text, text, text), public.set_order_status(uuid, text), public.touch(), public.unit_price(public.products, int), public.tier_for(int) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, uuid, int, text, text, text) to anon, authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;

-- ───────── Imágenes ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('imagenes', 'imagenes', true, 5242880, array['image/webp','image/jpeg','image/png']) on conflict (id) do nothing;
create policy muri_admin_ins on storage.objects for insert to authenticated with check (bucket_id = 'imagenes' and (select public.is_admin()));
create policy muri_admin_upd on storage.objects for update to authenticated using (bucket_id = 'imagenes' and (select public.is_admin()));
create policy muri_admin_del on storage.objects for delete to authenticated using (bucket_id = 'imagenes' and (select public.is_admin()));
create policy muri_admin_sel on storage.objects for select to authenticated using (bucket_id = 'imagenes' and (select public.is_admin()));
