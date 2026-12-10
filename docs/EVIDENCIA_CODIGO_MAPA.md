# Mapa de evidencias de implementación para el informe de Etapa 3

Este mapa facilita localizar el código que se debe citar en el informe final. La evidencia de ejecución (capturas, logs y reportes) se debe generar en el equipo del grupo; no se han inventado resultados.

| Elemento exigido | Archivo de referencia | Qué verificar / capturar |
|---|---|---|
| JWT/OIDC, firma, issuer, audience, expiración | `backend/src/middleware/auth.js`; `backend/src/routes/auth.routes.js`; `backend/src/adapters/idp.adapter.js` | OIDC real después de recibir issuer/JWKS/client del Grupo 1/3; stub solo como laboratorio. |
| RBAC por rol | `backend/src/middleware/auth.js`; `backend/src/routes/*.routes.js`; `database/seeds/seed.sql` | 401 token ausente/expirado/manipulado y 403 por rol. |
| Revocación compartida | `backend/src/middleware/auth.js`; `backend/src/config/redis.js` | Ejecutar PNF-06: logout por Nodo 1 y reuso del token por Nodo 2. |
| Regla RN-11 (15 días) y carné | `backend/src/services/identity.service.js`; `backend/src/adapters/card.adapter.js` | Capturar resultados de 14, 15 y 16 días; aún falta un carné de estudiante/docente para validar un flujo completo en la app. |
| Solvencia de estudiante (RN-10) | `backend/src/adapters/colecturia.adapter.js`; `backend/src/services/identity.service.js` | ST-07/ST-04; Grupo 5 debe entregar API/credencial para activar modo HTTP y hacer E2E. |
| INT-08 API de multas ofrecida a Grupo 2 | `backend/src/routes/integration.routes.js`; `backend/src/services/fine-query.service.js` | Grupo 2 confirmó E2E con EST-001, EST-002 y un identificador inexistente. |
| INT-04 notificaciones | `backend/src/adapters/messaging.adapter.js`; `backend/src/services/notification.service.js` | Contrato Grupo 7 confirmado; falta activar HTTP y verificar recepción iniciada desde Biblioteca. |
| Reserva atómica (RN-06/RN-12) | `backend/src/services/reservation.service.js`; `database/schema.sql` (reserva activa por ejemplar) | Probar solicitudes simultáneas; una única reserva por ejemplar. |
| Préstamo atómico (RN-06/RN-12) | `backend/src/services/loan.service.js`; `database/schema.sql` (`active_copy_id`, índice UNIQUE y FK) | PNF-01 y test concurrente de ST-04. |
| Devolución única (RN-01/RN-02/RN-03) | `backend/src/services/return.service.js`; `database/schema.sql` (`uq_returns_loan`, `chk_loans_returned`) | Dos devoluciones concurrentes: una aceptada y otra 409. |
| Consultas parametrizadas / ORM | `backend/src/services/*.service.js`; `backend/src/config/db.js` | Revisar llamadas `pool.execute` con parámetros. |
| Privilegios mínimos | `database/init/10-create-runtime-users.sh` | `SHOW GRANTS FOR 'biblioteca_app'@'%';` y comprobar que no tiene DELETE, DROP, ALTER ni TRUNCATE. |
| Errores JSON estándar | `backend/src/utils/errors.js` | Capturar 400, 401, 403, 409, 422 y 503 sin trazas en HTTP. |
| Configuración externa | `.env.example`; `infrastructure/scripts/init-local.sh`; `docker-compose.yml` | Confirmar `.env.runtime` no incluye secretos root ni de reset; `.env.testing` solo para test-runner. |
| PWA instalable / limpieza local | `frontend/manifest.webmanifest`; `frontend/sw.js`; `frontend/app.js` | Instalar en navegador y verificar que logout elimina token y cachés. |
| Balanceador + 3 nodos + BD y Redis compartidos | `docker-compose.yml`; `infrastructure/nginx/nginx.conf` | Captura `docker compose ps`, `docker compose logs`, y tráfico distribuido. El Compose local es laboratorio, no prueba despliegue físico RESTR-01. |
