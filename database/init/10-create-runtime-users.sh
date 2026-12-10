#!/bin/sh
set -eu
: "${DB_PASSWORD:?DB_PASSWORD es requerido}"

mariadb --protocol=socket -uroot -p"${MARIADB_ROOT_PASSWORD}" "${MARIADB_DATABASE}" <<SQL
CREATE USER IF NOT EXISTS 'biblioteca_app'@'%' IDENTIFIED BY '${DB_PASSWORD}';
ALTER USER 'biblioteca_app'@'%' IDENTIFIED BY '${DB_PASSWORD}';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'biblioteca_app'@'%';
GRANT SELECT, INSERT, UPDATE ON \`${MARIADB_DATABASE}\`.* TO 'biblioteca_app'@'%';

FLUSH PRIVILEGES;
SQL
