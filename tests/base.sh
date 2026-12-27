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
# Concurrencia: 8 confirmaciones simultáneas del mismo pedido descuentan una sola vez
O=$($Q -At -c "update public.products set stock=10 where slug='lattafa-khamrah'; select create_order('[{\"slug\":\"lattafa-khamrah\",\"qty\":2}]', gen_random_uuid(), 126000, 'Ana', 'retiro')->>'number'" | tail -1)
for _ in 1 2 3 4 5 6 7 8; do $Q -At -c "set request.uid='00000000-0000-0000-0000-000000000001'; select set_order_status((select id from orders where number=$O),'confirmado')" >/dev/null & done; wait
[ "$($Q -At -c "select stock from products where slug='lattafa-khamrah'")" = 8 ] && echo "ok concurrencia"
