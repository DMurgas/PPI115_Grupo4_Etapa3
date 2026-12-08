#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ -f .env ]] || { echo "Falta .env"; exit 1; }
# Leer solo las dos variables necesarias; no hacer source de .env porque contiene
# valores dotenv (p. ej. IDP_SCOPES) que no son sintaxis shell.
MARIADB_ROOT_PASSWORD="$(grep -m1 '^MARIADB_ROOT_PASSWORD=' .env | cut -d= -f2-)"
DB_NAME="$(grep -m1 '^DB_NAME=' .env | cut -d= -f2-)"
[[ -n "$MARIADB_ROOT_PASSWORD" && -n "$DB_NAME" ]] || { echo "No se pudo leer la configuración de BD"; exit 1; }
mkdir -p backups
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
docker compose exec -T db mariadb-dump -uroot -p"$MARIADB_ROOT_PASSWORD" "$DB_NAME" > "backups/biblioteca-$stamp.sql"
chmod 600 "backups/biblioteca-$stamp.sql"
echo "Backup guardado en backups/biblioteca-$stamp.sql"
