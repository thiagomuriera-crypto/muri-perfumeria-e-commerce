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
 create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(id uuid, bucket_id text); alter table storage.objects enable row level security;
 grant usage on schema public, auth to anon, authenticated;"
$Q -f supabase/migrations/0001_muri.sql; $Q -f supabase/seed.sql; $Q -At -f tests/base.sql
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
