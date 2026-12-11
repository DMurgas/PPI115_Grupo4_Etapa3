# Matriz de cobertura del núcleo — Etapa 3 (borrador)

**Estado de este artefacto:** mapeo de código preparado; la ejecución real de las pruebas todavía está pendiente.

| CU | RF y CA de Etapa 1 cubiertos en el código | INT relacionadas | Suite / datasets | Estado de implementación |
|---|---|---|---|---|
| CU-01 Consultar catálogo | RF-01, RF-02; criterios CA-01.1 y CA-02.1 | INT-01 autenticación OIDC; INT-05 perfil IdP | ST-01, DS-01.01 a DS-01.10; DS-01.11 se valida mediante PNF-02 | Parcial hasta validar DDL, ejecución ST y un acceso real OIDC desde navegador |
| CU-02 Registrar reserva | RF-03, RF-04, RF-05, RF-06, RF-07, RF-08, RF-14, RF-15 y reglas RN-08 a RN-12 | INT-01, INT-02, INT-04; API de vigencia del Grupo 2 como integración adicional propuesta; INT-05 perfil IdP pendiente | ST-07, DS-07.01 a DS-07.14 | Parcial: Grupo 2 ya confirmó E2E de la API de multas ofrecida; Colecturía, Mensajería y OIDC aún impiden cerrar el flujo institucional completo |
| CU-03 Registrar préstamo | RF-05, RF-07, RF-09 a RF-15 y reglas RN-08 a RN-12 | INT-01, INT-02; API de vigencia del Grupo 2 como integración adicional propuesta; INT-05 perfil IdP pendiente | ST-04, DS-04.01 a DS-04.17 | Parcial: endpoint de multas ofrecido a G2 se probó; Colecturía y OIDC pendientes. Hace falta probar con carné de estudiante/docente en Biblioteca |
| CU-04 Registrar devolución | RF-26, RF-27, RF-28; RN-01, RN-02, RN-03, RN-13, RN-14 | INT-03, INT-04 | ST-10, DS-10.01 a DS-10.15 | Parcial: contrato Grupo 7 publicado, pero faltan recepción E2E; Colecturía sigue stub; pruebas de reintento pendientes |
| CU-05 Iniciar sesión / cerrar sesión | RF-05; controles de autenticación y cierre/revocación descritos en Etapa 2 | INT-01 OIDC/IdP | ST-02, DS-02.01 a DS-02.09; PNF-06 verifica revocación entre nodos | Parcial: modo OIDC activado y stub deshabilitado en despliegue operativo; falta completar E2E real desde navegador y guardar evidencia |

## Recuento de automatización preparada

- 74 tests `node:test`/Supertest en `backend/tests/st-suites.test.js` (incluye casos adicionales para INT-08 y escenarios de fallo).
- Los CSV `tests/ST-*_datasets.csv` conservan los 66 datasets de Etapa 2 para las cinco suites del núcleo. Los 65 datasets funcionales están referenciados en las pruebas automatizadas; DS-01.11 es de infraestructura y se cubre con PNF-02.
- Cada test llama a `resetSeed()` en `beforeEach`, que restaura datos sintéticos con `biblioteca_seed`. El runner usa `db-test`/`redis-test`; el reset bloquea nombres de base que no terminen en `_test`. Esos servicios tienen volúmenes separados de desarrollo.
- La existencia del test en código no equivale a PASS. Una vez Docker Desktop esté activo, ejecutar `docker compose --profile testing run --rm test-runner npm run test:st` y guardar los resultados.

## Pruebas no funcionales

| Protocolo | Script | Escenario / criterio | Estado |
|---|---|---|---|
| PNF-01 | `tests/pnf/pnf-01-concurrency.js` | 10 solicitudes simultáneas al mismo ejemplar por Nginx de test; exactamente un préstamo creado y nueve conflictos; al menos dos nodos observados | Pendiente de ejecución/evidencia |
| PNF-06 | `tests/pnf/pnf-06-revocation.js` | Logout en Nodo de test 1; reutilizar token en Nodo de test 2 y exigir 401 `TOKEN_REVOKED` | Pendiente de ejecución/evidencia |
| PNF-02 | `tests/pnf/pnf-02-failover.js` | Detener Nodo de test 1; Nginx de test debe seguir atendiendo `/api/v1/health`; iniciar el nodo al finalizar | Pendiente de ejecución/evidencia |

## Diferidos

Se declararán diferidos los RF/CU/RNF/PNF que no pertenezcan al núcleo según la guía: CU-06 a CU-12 (salvo dependencias técnicas necesarias), INT-09, PNF-03, PNF-04, PNF-05, manuales completos, instalador y HTTPS con CA interna. Confirmar los rangos exactos con la matriz final aprobada en Etapa 2 antes de cerrar el informe.
