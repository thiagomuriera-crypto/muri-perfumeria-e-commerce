#!/usr/bin/env bash
# Revisión completa antes de publicar, sin cuentas ni servicios reales. Compila, levanta la web local y corre todas las pruebas.
# Uso: npm run revisar     Opcionales: EXCEL=/ruta/planilla.xlsx  POSTGREST=/ruta/postgrest  AXE=/ruta/axe.min.js  SUPABASE=/ruta/al/cli   (lo que falte se informa como NO PROBADO)
set -uo pipefail
cd "$(dirname "$0")/.."; L=$(mktemp -d); T0=$SECONDS; bad=0; skip=0
# Las pruebas corren con precios fijos; al final se vuelve a compilar con el catálogo real.
export MURI_CATALOGO=tests/datos/catalogo.json
npm run build >"$L/build" 2>&1 || { tail -20 "$L/build"; echo "FALLA la compilación"; exit 1; }
npm run build:preview >"$L/preview" 2>&1 || { tail -20 "$L/preview"; exit 1; }
MURI_FRASCOS=tests/datos/frascos.json npx vite build --outDir dist-escenas >"$L/escenas0" 2>&1 || { tail -20 "$L/escenas0"; exit 1; }
curl -s -o /dev/null localhost:4173 && { echo "El puerto 4173 está ocupado: cerrá ese servidor y volvé a probar."; exit 1; }
node tests/servidor.cjs dist 4173 >/dev/null & W=$!; trap 'kill $W 2>/dev/null; rm -rf "$L"' EXIT; until curl -s -o /dev/null localhost:4173; do sleep .2; done
grupo(){ local n=() k; for k in "$@"; do local name=${k%%=*}; ( t=$SECONDS; timeout 170 bash -c "${k#*=}" >"$L/$name" 2>&1; echo $? >"$L/$name.c"; echo $((SECONDS-t)) >"$L/$name.t" ) & n+=($!); done; wait "${n[@]}"
  for k in "$@"; do name=${k%%=*}; if [ "$(cat "$L/$name.c")" = 0 ]; then printf 'ok     %-12s %4s comprobaciones  %3s s\n' "$name" "$(grep -c '^ok ' "$L/$name")" "$(cat "$L/$name.t")"; else bad=$((bad+1)); echo "FALLA  $name"; grep -v '^ok ' "$L/$name" | head -15 | cut -c1-300; fi; done; }
falta(){ skip=$((skip+1)); echo "NO PROBADO  $1: $2"; }
B(){ echo "$1=node tests/$1.cjs ${2:-}"; }
grupo "unitarias=node --test --test-reporter=tap tests/*.test.ts" "base=bash tests/base.sh" "$(B rutas)" "$(B novedades)"
grupo "$(B portada)" "$(B tarjetas)" "$(B confianza)"
grupo "$(B mayorista)" "$(B carrito)"
grupo "$(B preparacion)" "$(B escenas)"
grupo "$(B catalogo)" "$(B panel)"
grupo "$(B produccion)" "$(B recorrido "${EXCEL:+\"$EXCEL\"}")"
grupo "anchos=node tests/auditoria.cjs anchos" "enlaces=node tests/auditoria.cjs enlaces" "teclado=node tests/auditoria.cjs teclado"
[ -n "${EXCEL:-}" ] || falta "importar el Excel real" "falta EXCEL"
[ -n "${AXE:-}" ] && grupo "axe=node tests/auditoria.cjs axe" || falta "accesibilidad automática" "falta AXE"
grupo "peso=node tests/auditoria.cjs peso"
[ -n "${POSTGREST:-}" ] && grupo "integracion=bash tests/integracion.sh" || falta "tienda y panel contra una base local" "falta POSTGREST"
[ -n "${SUPABASE:-}" ] && grupo "supabase=bash tests/supabase.sh" || falta "runbook sobre Supabase local" "falta SUPABASE (ver tests/supabase.sh)"
[ -f .env.preview.local ] && grupo "$(B whatsapp)" || falta "destino de WhatsApp de la vista privada" "falta .env.preview.local"
unset MURI_CATALOGO; npm run build >"$L/build" 2>&1 && npm run build:preview >"$L/preview" 2>&1 || { bad=$((bad+1)); echo "FALLA la compilación con el catálogo real"; }
echo; echo "$bad con fallas, $skip sin probar, $((SECONDS-T0)) s. Esto no prueba Supabase, Netlify, teléfonos ni WhatsApp reales: ver docs/INFRAESTRUCTURA.md."; [ $bad = 0 ]
