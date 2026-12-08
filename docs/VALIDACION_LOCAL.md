# Verificación del paquete al momento de generarlo

## Verificaciones ejecutadas en el entorno de preparación

- `node --check` sobre los archivos JavaScript de backend, pruebas y PWA: sin errores de sintaxis.
- `bash -n` sobre los scripts shell: sin errores de sintaxis.
- Parseo JSON de `backend/package.json` y `frontend/manifest.webmanifest`: correcto.
- Parseo YAML de `docker-compose.yml`: correcto.
- Sintaxis del bloque Nginx probada dentro de un contexto `http`; para la prueba fuera de Docker se sustituyeron temporalmente los nombres DNS `app1`–`app3` por loopback, por lo que no valida la resolución DNS de Compose ni el failover real.
- Revisada la presencia de las cinco suites y de los CSV originales de datasets.
- Verificado que los 65 datasets funcionales aparecen referenciados en tests; DS-01.11 se identifica como prueba de infraestructura PNF-02.
- Revisado el contrato del Grupo 2; el endpoint de multas GET y el contrato POST de Etapa 2 se mantienen en paralelo.
- La comprobación `npm install --package-lock-only` no terminó porque el acceso al registro npm expiró; no se incluye `package-lock.json`. Las versiones directas quedan fijadas exactamente en `package.json`.

## Verificaciones que no se pudieron ejecutar

El contenedor usado para preparar el ZIP no tiene Docker ni cliente MariaDB (`docker: command not found`, `mariadb: command not found`). Por lo tanto, en esta sesión no fue posible:

- construir imágenes ni iniciar Compose;
- ejecutar el DDL contra MariaDB 10.11 real;
- ejecutar las 74 pruebas con MariaDB/Redis/Supertest instalados;
- medir PNF-01, PNF-02 o PNF-06;
- validar las conexiones de VPN a servicios de otros grupos.

La ausencia de ejecución no se presenta como PASS. En el equipo del grupo, completar primero `init-local.sh` y `up-local.sh`, después correr las suites y PNF, revisar reportes y corregir cualquier fallo real antes de entregar.


## Incidencia SQL observada en MariaDB 10.11.20

La segunda inicialización falló al evaluar `chk_reservations_active_copy`, porque esa expresión hacía referencia a `copy_id`, una columna FK con `ON UPDATE CASCADE`. El ajuste posterior elimina los CHECK que hacen referencia a columnas FK y conserva punteros normales `active_copy_id`/`pending_loan_id` con `UNIQUE` y FK. Aún debe ejecutarse el DDL completo en el equipo local para validar todos los objetos.
