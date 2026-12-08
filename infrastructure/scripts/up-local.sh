#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ -f .env && -f .env.runtime && -f .env.testing ]] || { echo "Primero ejecuta ./infrastructure/scripts/init-local.sh"; exit 1; }
docker compose up -d --build
READY=0
for i in {1..40}; do
  if curl -fsS http://localhost:8080/api/v1/health >/dev/null; then READY=1; break; fi
  sleep 2
done
if [[ "$READY" -ne 1 ]]; then
  echo "El Balanceador no alcanzó estado saludable. Estado de servicios:"
  docker compose ps
  echo "Revisa los logs con: docker compose logs --tail=120 app1 app2 app3 db redis nginx"
  exit 1
fi
docker compose exec -T app1 node src/scripts-seed.js
echo "Sistema iniciado: http://localhost:8080"
echo "Nodos de laboratorio: 127.0.0.1:3001, :3002 y :3003"
docker compose ps
