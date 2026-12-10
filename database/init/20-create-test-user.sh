#!/bin/sh
set -eu
: "${DB_SEED_PASSWORD:?DB_SEED_PASSWORD es requerido para el esquema aislado de pruebas}"

mariadb --protocol=socket -uroot -p"${MARIADB_ROOT_PASSWORD}" "${MARIADB_DATABASE}" <<SQL
CREATE USER IF NOT EXISTS 'biblioteca_seed'@'%' IDENTIFIED BY '${DB_SEED_PASSWORD}';
ALTER USER 'biblioteca_seed'@'%' IDENTIFIED BY '${DB_SEED_PASSWORD}';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'biblioteca_seed'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${MARIADB_DATABASE}\`.* TO 'biblioteca_seed'@'%';
FLUSH PRIVILEGES;
SQL
