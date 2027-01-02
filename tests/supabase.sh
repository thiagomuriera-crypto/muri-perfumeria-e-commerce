#!/usr/bin/env bash
# Runbook de prueba completo contra un Supabase LOCAL de verdad (Postgres 17, Auth, PostgREST y Storage oficiales), sin cuentas ni costo.
# Uso: bash tests/supabase.sh    Hace falta Docker. SUPABASE=/ruta/al/cli si no está instalado (npm i supabase, en otra carpeta).
# No toca ningún proyecto en la nube: solo usa 127.0.0.1. Al empezar vuelve a crear la base local "muri-local".
set -euo pipefail; export DO_NOT_TRACK=1
cd "$(dirname "$0")/.."; SB=${SUPABASE:-supabase}; command -v "$SB" >/dev/null || { echo "Falta el CLI de Supabase: SUPABASE=/ruta/al/cli"; exit 2; }; docker info >/dev/null 2>&1 || { echo "Falta Docker en marcha"; exit 2; }
X="studio,imgproxy,logflare,vector,edge-runtime,realtime,mailpit,postgres-meta,supavisor"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
"$SB" start -x $X >"$T/log" 2>&1 || { tail -5 "$T/log"; exit 1; }; "$SB" db reset --local >"$T/log" 2>&1 || { tail -5 "$T/log"; exit 1; }
"$SB" status -o json 2>/dev/null >"$T/st"; v(){ node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8");const j=JSON.parse(t.slice(t.indexOf("{")));process.stdout.write(j[process.argv[2]]??"")' "$T/st" "$1"; }
export API=$(v API_URL) PUB=$(v PUBLISHABLE_KEY) SECRET=$(v SECRET_KEY) DB_URL=$(v DB_URL) SB X
case "$API$DB_URL" in *127.0.0.1*127.0.0.1*) ;; *) echo "No es la base local: no sigo."; exit 1;; esac
# pg_dump y psql de la misma versión que la base, los del propio contenedor.
mkdir "$T/pg"; for k in psql pg_dump; do printf '#!/bin/sh\nexec docker exec -i supabase_db_muri-local %s "$@"\n' $k >"$T/pg/$k"; chmod +x "$T/pg/$k"; done
export PG_BIN="$T/pg" IN_URL="postgresql://postgres:postgres@127.0.0.1:5432/postgres"
[ "$("$T/pg/psql" "$IN_URL" -Atc 'select count(*) from products')" = 73 ] || { echo "La semilla real no cargó los 73"; exit 1; }
# De acá en más, precios fijos de prueba.
{ echo 'truncate public.products cascade;'; cat tests/datos/seed.sql; } | "$T/pg/psql" "$IN_URL" -q -v ON_ERROR_STOP=1 >/dev/null
node tests/supabase.cjs
