# Estado de validación local

**Revisión base:** 2026-12-09 (histórica); la actualización vigente está fechada abajo. Este archivo no sustituye los artefactos de evidencia de la entrega.

## Actualización de OIDC — 2026-12-11

- Grupo 1/3 entregó el emisor `https://10.77.1.10:8444`, endpoints, cliente confidencial `grupo-04-app`, autenticación `client_secret_basic`, callback exacto `https://10.77.4.10:8081/api/v1/auth/callback` y CA pública.
- Se implementaron el intercambio Basic + PKCE, validación del ID token y UserInfo, sesión opaca compartida en Redis, cookie segura HttpOnly, cierre de sesión y verificación de origen en escrituras. La UI ya no recibe tokens OIDC en el fragmento ni los guarda en almacenamiento web.
- La CA pública de Campus quedó en `infrastructure/certs/campus-ca.crt`, se verificó su huella contra la guía y se montó para los nodos Node mediante `NODE_EXTRA_CA_CERTS`.
- La configuración privada `.env.runtime` usa `AUTH_MODE=oidc`; el secreto del cliente permanece en ese archivo ignorado por Git. La base se respaldó y migró; no se crearon ni modificaron filas de usuarios. El acceso sintético no está habilitado en el despliegue operativo.
- Se comprobó previamente que el discovery y JWKS de Campus responden HTTP 200 desde un nodo, usando la CA pública montada. Esta actualización debe confirmar la reconstrucción, `/auth/status` (`institutional_login_enabled=true`, `lab_login_enabled=false`) y login E2E desde navegador. La CA recibida expira el 2026-12-23 05:13 UTC; renovar antes de continuar después de esa fecha.
- Actualización: `app1`, `app2` y `app3` quedaron `healthy`; `db` y `redis` también están saludables y `nginx-campus` está activo. Desde `app1`, `/api/v1/auth/status` devolvió HTTP 200 con login institucional `true` y laboratorio `false`; `/api/v1/auth/login` respondió 302 hacia `/oidc/authorize` de Campus y emitió la cookie de estado; `/api/v1/auth/dev-token` devolvió 404. Esto comprueba configuración y redirección OIDC, no la autenticación final de una persona. La coordinadora debe completar el login en navegador.

## Actualización de coordinación — 2026-12-10

- La coordinadora reportó que el sitio de Biblioteca ya funciona en la VPN y abrió desde su equipo `https://10.77.1.10:8091/grupo01/catalogos` correctamente. La prueba de TCP en ese destino devolvió `TcpTestSucceeded: True` después de agregar una ruta persistente a `10.77.0.0/16` vía `10.77.4.1` y configurar DNS `10.77.0.2` en el adaptador SoftEther. Este resultado verifica esa conexión web entre grupos, no OIDC, las APIs externas ni las suites del núcleo.
- En esta auditoría, `docker compose ps` no pudo consultar el engine porque el proceso recibió `permission denied` en `dockerDesktopLinuxEngine`. No inferir por ese error que los servicios estén apagados; el estado de contenedores no quedó verificado aquí.
- No se ejecutaron suites ST ni PNF. La evidencia reportada por chat debe guardarse en `evidence/runtime/` con salida/captura legible antes de presentarla en el informe.
- Seguimiento: se encontró que `CORS_ALLOWED_ORIGINS` solo incluía `localhost:8080` y `127.0.0.1:8080`, por lo que rechazaba los orígenes HTTPS usados por Biblioteca en la VPN. El origen del proxy y las URL directas conocidas de Biblioteca se añadieron a `.env`, `.env.runtime` y `.env.example`. Se recrearon `app1`, `app2` y `app3`; `docker compose ps` los mostró `healthy`, al igual que MariaDB y Redis. La coordinadora compartió después una captura donde el botón de laboratorio inicia sesión como `Estudiante Sintético 002` y la pantalla muestra el catálogo con cinco materiales. La captura confirma que el flujo sintético y la carga del catálogo funcionan desde el navegador, pero no muestra la URL de origen y no configura ni verifica OIDC.
- La comprobación CORS `OPTIONS` ejecutada dentro de `app1` devuelve HTTP 204 y `Access-Control-Allow-Origin: https://biblioteca.campus.dpdns.org:8443`. Los tres nodos, MariaDB y Redis aparecen saludables.
- El healthcheck por el host directo `https://biblioteca.campus.ues:8081/api/v1/health` devuelve JSON `status=ok`, nodo 3, BD y Redis activos. En una comprobación previa, el dominio proxy `https://biblioteca.campus.dpdns.org:8443/api/v1/health` devolvió la página HTML de la PWA en lugar del JSON. Como la captura posterior de la UI no muestra la URL utilizada, hay que repetir el healthcheck en el origen exacto antes de concluir si el proxy aún necesita una ruta `/api/`.
- Chrome muestra advertencia de certificado no confiable al ir directamente a `biblioteca.campus.ues:8081`, porque ese listener usa el certificado autofirmado del laboratorio. Hace falta que los clientes confíen en la CA/certificado aprobado o usar el proxy institucional correctamente configurado.
- El acceso de laboratorio desde la UI quedó confirmado por la captura descrita arriba. No se ejecutaron suites ST/PNF. La captura no permite identificar si la sesión se abrió por el host proxy o por un listener directo; además, la comprobación previa de `/api/v1/health` en el host proxy devolvió HTML de la PWA, por lo que se debe repetir ese healthcheck con la misma URL visible en el navegador antes de cerrar la verificación del proxy. Esto no configura ni verifica OIDC.

## Hallazgos de esta revisión

- El código contiene cinco suites ST con 74 casos declarados y los tres protocolos PNF requeridos en esta matriz. La presencia de scripts no constituye resultado PASS.
- Se corrigió el aislamiento del runner: Compose ahora tiene `db-test` y `redis-test`, `.env.testing` apunta a ellos, y `resetSeed()` solo acepta una base cuyo nombre termine en `_test`.
- En volúmenes MariaDB persistentes creados con una versión anterior, `biblioteca_seed` podría seguir existiendo en la base runtime porque los scripts de `/docker-entrypoint-initdb.d` no se vuelven a ejecutar al reiniciar un volumen. Verificarlo y retirar esa cuenta con administración de BD si existe; no borrar el volumen para forzar la migración.
- La comprobación inicial de `docker compose ps` no pudo consultar servicios porque Docker Desktop no tenía disponible el daemon Linux (`dockerDesktopLinuxEngine` no existe/no está iniciado). En seguimiento se levantó el daemon, se verificaron contenedores saludables y se recrearon los tres nodos de aplicación. No se ejecutaron suites, DDL en MariaDB, protocolos PNF ni pruebas VPN en esta revisión.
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
