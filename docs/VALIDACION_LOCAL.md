# Estado de validación local

**Auditoría:** 2026-12-09. Este archivo registra qué se comprobó en esta revisión; no sustituye los artefactos de evidencia de la entrega.

## Hallazgos de esta revisión

- El código contiene cinco suites ST con 74 casos declarados y los tres protocolos PNF requeridos en esta matriz. La presencia de scripts no constituye resultado PASS.
- Se corrigió el aislamiento del runner: Compose ahora tiene `db-test` y `redis-test`, `.env.testing` apunta a ellos, y `resetSeed()` solo acepta una base cuyo nombre termine en `_test`.
- En volúmenes MariaDB persistentes creados con una versión anterior, `biblioteca_seed` podría seguir existiendo en la base runtime porque los scripts de `/docker-entrypoint-initdb.d` no se vuelven a ejecutar al reiniciar un volumen. Verificarlo y retirar esa cuenta con administración de BD si existe; no borrar el volumen para forzar la migración.
- `docker compose ps` no pudo consultar servicios porque Docker Desktop no tenía disponible el daemon Linux (`dockerDesktopLinuxEngine` no existe/no está iniciado). Por tanto no se ejecutaron suites, DDL en MariaDB, protocolos PNF ni pruebas VPN en esta revisión.
- Las notas heredadas de preparación de ZIP indicaban que el DDL debía probarse en MariaDB 10.11. La incidencia previa de CHECK/FK se documenta abajo; todavía hace falta una inicialización real del esquema de prueba para confirmar todos los objetos.
- Grupo 2 confirmó y completó su E2E de la API de multas de Biblioteca: `EST-001` solvente, `EST-002` con multa y desconocido 404 fail-closed. Esto acredita INT-02 de Grupo 2 (consumidor de nuestra API), no sustituye la ejecución de las pruebas del núcleo.
- Grupo 7 publicó el contrato del endpoint de mensajería. Falta configurar el secreto local con `MESSAGING_MODE=http`, ejecutar un envío desde Biblioteca y confirmar recepción en el buzón/canal de prueba.

## Incidencia SQL observada previamente

Una inicialización anterior falló en MariaDB 10.11.20 al evaluar `chk_reservations_active_copy`, porque hacía referencia a `copy_id`, columna FK con `ON UPDATE CASCADE`. El esquema se ajustó para retirar los CHECK sobre columnas FK y conservar punteros `active_copy_id`/`pending_loan_id` con restricciones UNIQUE y FK. La solución aún debe verificarse con una inicialización desde cero de `db-test`.

## Próxima validación ejecutable

1. Iniciar Docker Desktop y esperar a que el motor indique que está listo.
2. Regenerar archivos locales sin sobrescribir `.env`: `./infrastructure/scripts/init-local.sh`.
3. Ejecutar `docker compose --profile testing run --rm test-runner npm run test:st`.
4. Levantar el stack aislado PNF con `docker compose --profile testing up -d --build test-nginx`; luego ejecutar PNF-01, PNF-06 y PNF-02. Las llamadas y los resets se dirigen a `db-test`/`redis-test` y a nodos/Balanceador de test, no a desarrollo. Conservar salidas, métricas, marcas de tiempo y nodos observados en `evidence/runtime/`.
5. Realizar el envío real del Grupo 7 solo después de poner su credencial en `.env` local y validar la CA; guardar evidencia sin publicar tokens ni datos personales.

No usar `docker compose down -v` para iniciar pruebas; borraría volúmenes. El reinicio determinista de las pruebas se limita al esquema y Redis de test.
