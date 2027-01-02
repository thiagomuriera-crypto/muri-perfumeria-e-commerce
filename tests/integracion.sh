#!/usr/bin/env bash
# Integración completa SIN cuentas: la tienda real en Chromium contra PostgREST (el mismo servidor que usa Supabase) y un Postgres local descartable con la migración.
# Solo el ingreso (Auth) está simulado. Uso:  POSTGREST=/ruta/postgrest bash tests/integracion.sh   (binario oficial: github.com/PostgREST/postgrest/releases)
set -euo pipefail
cd "$(dirname "$0")/.."; [ -x "${POSTGREST:-}" ] || { echo "Falta POSTGREST=/ruta/al/binario"; exit 2; }
B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); chown postgres "$D"; P=54398
run(){ su postgres -c "$*"; }
run "$B/initdb -D $D/d -A trust >/dev/null && $B/pg_ctl -D $D/d -o '-p $P -k $D' -w start >/dev/null"; R=
trap '[ -n "$R" ] && kill $R 2>/dev/null; run "$B/pg_ctl -D $D/d -m immediate stop >/dev/null"; rm -rf "$D"' EXIT
Q="psql -h $D -p $P -U postgres -v ON_ERROR_STOP=1 -q"
$Q <<'S'
create role anon; create role authenticated; create role authenticator login noinherit; grant anon, authenticated to authenticator; create schema auth; create schema storage; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid $$;
create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(id uuid, bucket_id text, name text); alter table storage.objects enable row level security;
grant usage on schema public, auth to anon, authenticated;
S
$Q -f supabase/migrations/0001_muri.sql; $Q -f tests/datos/seed.sql >/dev/null
$Q -c "insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'); insert into public.admins values ('00000000-0000-0000-0000-000000000001'); update public.products set active=true;"
export JWT=$(head -c 32 /dev/urandom | base64 | tr -d '=+/') PGRST_PORT=54397
PGRST_DB_URI="postgres://authenticator@localhost:$P/postgres" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$JWT" PGRST_SERVER_PORT=$PGRST_PORT PGRST_LOG_LEVEL=error "$POSTGREST" >"$D/rest.log" 2>&1 & R=$!
for _ in $(seq 50); do curl -sf -o /dev/null "http://localhost:$PGRST_PORT/categories" && break; sleep .2; done
PSQL="$Q -At" node tests/integracion.cjs
