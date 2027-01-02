#!/usr/bin/env bash
# Respaldo y recuperación de los datos de MURI.   guardar <carpeta privada>  |  restaurar <archivo.sql>
# La conexión va en la variable MURI_DB_URL (Supabase, Connect): nunca en un archivo del repositorio.
# El respaldo tiene nombres y localidades de clientes: guardalo cifrado y fuera de este repositorio, que es público.
# No incluye las fotos (Storage) ni los usuarios (Authentication): se copian aparte. Ver docs/INFRAESTRUCTURA.md.
set -euo pipefail
: "${MURI_DB_URL:?Falta la variable MURI_DB_URL}"; R=$(cd "$(dirname "$0")/.." && pwd); PG=${PG_BIN:+$PG_BIN/}
q(){ "${PG}psql" "$MURI_DB_URL" -v ON_ERROR_STOP=1 -qAt "$@"; }
case "${1:-}" in
  guardar) D=$(realpath -m "${2:?Falta la carpeta}"); case "$D/" in "$R"/*) echo "Elegí una carpeta fuera del repositorio: el respaldo tiene datos de clientes."; exit 1;; esac
    s=$(q -c "show server_version_num"); c=$("${PG}pg_dump" --version | grep -oE "[0-9]+" | head -1); [ "$c" -ge $((s/10000)) ] || { echo "La base es Postgres $((s/10000)) y tu pg_dump es $c: instalá postgresql-client-$((s/10000)), o indicá su carpeta en PG_BIN."; exit 1; }
    umask 077; mkdir -p "$D"; F="$D/muri-$(date -u +%Y%m%d-%H%M%S).sql"
    "${PG}pg_dump" "$MURI_DB_URL" --data-only --no-owner --no-privileges --schema=public --exclude-table=public.order_attempts --exclude-table=public.admins >"$F.tmp" || { rm -f "$F.tmp"; exit 1; }; mv "$F.tmp" "$F"; echo "$F";;
  restaurar) F=${2:?Falta el archivo}; [ -s "$F" ] || { echo "No existe $F"; exit 1; }
    [ "$(q -c "select (select count(*) from public.products) + (select count(*) from public.orders) + (select count(*) from public.site_content)")" = 0 ] || { echo "La base de destino ya tiene datos y no se pisa. Usá una base nueva, con la migración aplicada y sin el catálogo inicial."; exit 1; }
    { echo "set session_replication_role = replica; delete from public.categories;"; cat "$F"; } | q --single-transaction -f - >/dev/null; q -F ' ' -c "select 'Restaurado:', (select count(*) from public.products), 'perfumes,', (select count(*) from public.orders), 'pedidos'";;
  *) echo "Uso: MURI_DB_URL=… bash scripts/respaldo.sh guardar <carpeta privada> | restaurar <archivo.sql>"; exit 2;;
esac
