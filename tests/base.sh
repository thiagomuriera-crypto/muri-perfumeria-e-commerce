#!/usr/bin/env bash
# Prueba la migración en un Postgres local descartable (no toca ningún proyecto real).
set -euo pipefail
cd "$(dirname "$0")/.."; B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); chown postgres "$D"; P=54399
run(){ su postgres -c "$*"; }
run "$B/initdb -D $D/d -A trust >/dev/null && $B/pg_ctl -D $D/d -o '-p $P -k $D' -w start >/dev/null"
trap 'run "$B/pg_ctl -D $D/d -m immediate stop >/dev/null"; rm -rf "$D"' EXIT
Q="psql -h $D -p $P -U postgres -v ON_ERROR_STOP=1 -q"
$Q -c "create role anon; create role authenticated; create schema auth; create schema storage; create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('request.uid', true), '')::uuid \$\$;
 create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(id uuid, bucket_id text, name text); alter table storage.objects enable row level security;
 grant usage on schema public, auth to anon, authenticated;"
$Q -f supabase/migrations/0001_muri.sql; $Q -f tests/datos/seed.sql; $Q -At -f tests/base.sql
A="set request.uid='00000000-0000-0000-0000-000000000001';"; eq(){ [ "$1" = "$2" ] || { echo "FALLA $3: $1 <> $2"; exit 1; }; echo "ok $3"; }
stock(){ $Q -At -c "select stock from products where slug='lattafa-khamrah'"; }
pedir(){ $Q -At -c "select create_order('[{\"slug\":\"lattafa-khamrah\",\"qty\":$1}]', gen_random_uuid(), $((63000*$1)), 'Ana', 'retiro')->>'number'" | tail -1; }
estado(){ $Q -At -c "$A select set_order_status((select id from orders where number=$1),'$2','$3')" >/dev/null 2>&1; }
$Q -c "delete from order_attempts; update orders set created_at=created_at - interval '1 hour'; update products set stock=10 where slug='lattafa-khamrah'"
# 8 confirmaciones y 8 anulaciones simultáneas del mismo pedido cuentan una sola vez
O=$(pedir 2); for _ in 1 2 3 4 5 6 7 8; do estado $O pendiente confirmado & done; wait || true; eq "$(stock)" 8 "8 confirmaciones simultáneas descuentan una vez"
for _ in 1 2 3 4 5 6 7 8; do estado $O confirmado cancelado & done; wait || true; eq "$(stock)" 10 "8 anulaciones simultáneas devuelven una vez"
# dos pedidos distintos compiten por la última unidad
$Q -c "update products set stock=1 where slug='lattafa-khamrah'"; X=$(pedir 1); Y=$(pedir 1); estado $X pendiente confirmado & estado $Y pendiente confirmado & wait || true
eq "$(stock) $($Q -At -c "select count(*) from orders where status='confirmado' and number in ($X,$Y)")" "0 1" "la última unidad se vende una sola vez"
# una venta y una edición del stock a la vez: nunca se pierde ninguna en silencio
$Q -c "update products set stock=10 where slug='lattafa-khamrah'"; Z=$(pedir 2); R=$(mktemp); estado $Z pendiente confirmado & { $Q -At -c "$A select save_products('[{\"slug\":\"lattafa-khamrah\",\"was\":{\"stock\":10},\"set\":{\"stock\":20}}]')" >/dev/null 2>&1 && echo si >"$R"; } & wait || true
[ -s "$R" ] && E=18 || E=8; rm -f "$R"; eq "$(stock)" $E "venta y edición simultáneas no se pisan"
# anular una venta cuando el stock cambió en el medio: se suma a lo que hay, y si está a confirmar no se inventa nada
$Q -c "update products set stock=5 where slug='lattafa-khamrah'"; V=$(pedir 2); estado $V pendiente confirmado; $Q -At -c "$A select save_products('[{\"slug\":\"lattafa-khamrah\",\"was\":{\"stock\":3},\"set\":{\"stock\":20}}]')" >/dev/null; estado $V confirmado pendiente; eq "$(stock)" 22 "la anulación suma sobre el stock actual"
estado $V pendiente confirmado; $Q -c "update products set stock=null where slug='lattafa-khamrah'"; estado $V confirmado cancelado; eq "$(stock)|$($Q -At -c "select delta from stock_movements where order_id=(select id from orders where number=$V) order by id desc limit 1")" "|0" "con stock a confirmar la anulación queda anotada y no inventa unidades"
estado $V cancelado confirmado; eq "$($Q -At -c "select status from orders where number=$V")|$(stock)" "confirmado|" "sin stock cargado se confirma y no inventa unidades"
# la tienda y la base calculan el mismo precio para todo el catálogo
node --input-type=module -e "import { toCent, unitPrice } from './src/lib/pricing.ts'; import { readFileSync } from 'node:fs'; for (const p of JSON.parse(readFileSync('tests/datos/catalogo.json', 'utf8')).filter(p => p.price_retail)) for (const o of [null, toCent(p.price_retail * .9)]) for (const t of [1, 2, 3]) console.log([p.slug, o ?? '', t, unitPrice({ ...p, offer_price: o }, t)].join('|'))" | sort > "$D/web.txt"
$Q -At -v j="$(cat tests/datos/catalogo.json)" > "$D/base.txt" <<'SQL'
select x->>'slug'||'|'||coalesce(trim_scale(o)::text,'')||'|'||t||'|'||trim_scale(public.unit_price(jsonb_populate_record(null::public.products, x || jsonb_build_object('offer_price', o)), t))
  from jsonb_array_elements(:'j'::jsonb) x, unnest(array[false, true]) k, lateral (select case when k then round((x->>'price_retail')::numeric * .9, 2) end o) y, generate_series(1,3) t where x->>'price_retail' is not null;
SQL
sort -o "$D/base.txt" "$D/base.txt"; cmp "$D/web.txt" "$D/base.txt" && eq "$(( $(wc -l < "$D/base.txt") > 390 ))" 1 "web y base calculan igual los tres escalones, con y sin oferta ($(wc -l < "$D/base.txt") precios)"
# puesta en marcha en bases nuevas: administrador inicial, verificación, respaldo y recuperación
nueva(){ $Q -c "create database $1" ; N="psql -h $D -p $P -U postgres -d $1 -v ON_ERROR_STOP=1 -q -At"; $N -c "create schema auth; create schema storage; create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as \$\$ select null::uuid \$\$; create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(id uuid, bucket_id text, name text); alter table storage.objects enable row level security;"; $N -f supabase/migrations/0001_muri.sql; }
nueva uno; $N -f tests/datos/seed.sql; admin(){ sed "s/ESCRIBIR_CORREO_ACA/$1/" supabase/primer_admin.sql | $N -f - 2>&1 || true; }; dice(){ case "$1" in *"$2"*) echo "ok $3";; *) echo "FALLA $3: $1"; exit 1;; esac; }
for x in "ESCRIBIR_CORREO_ACA|Falta escribir" "duenio@example.com|No hay un usuario confirmado"; do dice "$(admin "${x%|*}")" "${x#*|}" "administrador inicial: ${x#*|}"; done
$N -c "insert into auth.users values (gen_random_uuid(),'duenio@example.com',now()),(gen_random_uuid(),'sin-confirmar@example.com',null)"; dice "$(admin sin-confirmar@example.com)" "No hay un usuario confirmado" "administrador inicial: no acepta un correo sin confirmar"
admin Duenio@example.com >/dev/null; dice "$(admin duenio@example.com)" "Ya hay un administrador" "administrador inicial: no se repite"; eq "$($N -c 'select count(*) from admins')" 1 "administrador inicial: se asigna una sola vez"
eq "$($N -F ' ' -f supabase/verificar.sql | grep -c '^ok')|$($N -F ' ' -f supabase/verificar.sql | grep -vc '^ok')" "16|0" "verificar.sql: los 16 controles dan bien en una base recién armada"
$N -c "create table public.ajena(x int); update products set stock=5, price_wholesale=null where slug='lattafa-khamrah'; grant update on products to anon"; eq "$($N -F ' ' -f supabase/verificar.sql | grep -c '^REVISAR')" 4 "verificar.sql: detecta tablas ajenas, permisos de más y stock cargado"
$N -c "drop table public.ajena; revoke update on products from anon; update products set price_wholesale=53550 where slug='lattafa-khamrah'; insert into site_content values ('settings','{\"whatsapp\":\"5491100000000\"}'); select create_order('[{\"slug\":\"lattafa-yara-moi\",\"qty\":3}]', gen_random_uuid(), 147262.50, 'Íñigo ''Peña''; drop', 'retiro')" >/dev/null
foto(){ for t in products orders order_items site_content categories order_events stock_movements; do $N -c "select '$t', md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from public.$t x"; done; }; foto > "$D/a.txt"; U="postgres://postgres@localhost:$P"; export PG_BIN=$B
dice "$(MURI_DB_URL="$U/uno" bash scripts/respaldo.sh guardar respaldos-prueba 2>&1 || true)" "fuera del repositorio" "el respaldo no se guarda dentro del repositorio"; F=$(MURI_DB_URL="$U/uno" bash scripts/respaldo.sh guardar "$D/r"); eq "$(stat -c %a "$F")" 600 "el respaldo queda legible solo para quien lo hizo"
dice "$(MURI_DB_URL="$U/uno" bash scripts/respaldo.sh restaurar "$F" 2>&1 || true)" "ya tiene datos" "recuperar no pisa una base con datos"
nueva dos; MURI_DB_URL="$U/dos" bash scripts/respaldo.sh restaurar "$F"; foto > "$D/b.txt"; cmp "$D/a.txt" "$D/b.txt"; echo "ok respaldo y recuperación: productos, pedidos, contenido e historial idénticos"
eq "$($N -c "select create_order('[{\"slug\":\"lattafa-khamrah\",\"qty\":1}]', gen_random_uuid(), 63000, 'Ana', 'retiro')->>'number'")" 2 "después de recuperar, la numeración de pedidos sigue"
nueva tres; { echo "basura;"; cat "$F"; } > "$D/roto.sql"; { MURI_DB_URL="$U/tres" bash scripts/respaldo.sh restaurar "$D/roto.sql" >/dev/null 2>&1 && echo mal || true; }; eq "$($N -c 'select (select count(*) from products), (select count(*) from categories)')" "0|2" "un archivo dañado no deja nada a medias"
