#!/usr/bin/env bash
# Con el compose levantado: sube un archivo por el balanceador, lo descarga y
# comprueba que las peticiones se repartieron entre las tres réplicas.
#   scripts/probar.sh [http://localhost:8080]
set -uo pipefail
base="${1:-http://localhost:8080}"
fallas=0
tmp=$(mktemp -d)
printf '%%PDF-1.4 prueba del portal' > "$tmp/apuntes.pdf"

id=$(curl -s -F titulo="Apuntes de prueba" -F subido_por="Prueba de CI" -F categoria_id=1 \
  -F "archivo=@$tmp/apuntes.pdf;type=application/pdf" "$base/api/recursos" | python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])')
[[ -n "$id" ]] && echo "ok     subió el recurso $id" || { echo "FALLA  no se pudo subir"; exit 1; }

replicas=$(for _ in $(seq 9); do
  contenido=$(curl -s -D "$tmp/cab" "$base/api/recursos/$id/archivo")
  [[ "$contenido" == "%PDF-1.4 prueba del portal" ]] || echo "DESCARGA-MAL" >&2
  grep -i '^x-replica' "$tmp/cab" | tr -d '\r'
done | sort -u | wc -l)
if (( replicas == 3 )); then echo "ok     9 descargas repartidas entre 3 réplicas"; else echo "FALLA  respondieron $replicas réplicas"; fallas=$((fallas + 1)); fi

codigo=$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$base/api/recursos/$id")
[[ "$codigo" == 204 ]] && echo "ok     borrado" || { echo "FALLA  borrado ($codigo)"; fallas=$((fallas + 1)); }
curl -s "$base/" | grep -q "Portal Académico" && echo "ok     interfaz" || { echo "FALLA  interfaz"; fallas=$((fallas + 1)); }

rm -rf "$tmp"
echo "$fallas fallas"
exit $((fallas > 0))
