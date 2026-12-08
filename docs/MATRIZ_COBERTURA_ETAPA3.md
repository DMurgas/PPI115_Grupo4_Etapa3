# Matriz de cobertura del núcleo — Etapa 3 (borrador)

**Estado de este artefacto:** mapeo de código preparado; la ejecución real de las pruebas todavía está pendiente.

| CU | RF y CA de Etapa 1 cubiertos en el código | INT relacionadas | Suite / datasets | Estado de implementación |
|---|---|---|---|---|
| CU-01 Consultar catálogo | RF-01, RF-02; criterios CA-01.1 y CA-02.1 | INT-01 para identidad/autenticación; INT-05 perfil IdP pendiente de contrato real | ST-01, DS-01.01 a DS-01.10; DS-01.11 se valida mediante PNF-02 | Parcial hasta validar DDL, ejecución ST y datos reales del IdP |
| CU-02 Registrar reserva | RF-03, RF-04, RF-05, RF-06, RF-07, RF-08, RF-14, RF-15 y reglas RN-08 a RN-12 | INT-01, INT-02, INT-04; API de vigencia del Grupo 2 como integración adicional propuesta; INT-05 perfil IdP pendiente | ST-07, DS-07.01 a DS-07.14 | Parcial: stubs para Carné/Colecturía/Mensajería; contrato real pendiente |
| CU-03 Registrar préstamo | RF-05, RF-07, RF-09 a RF-15 y reglas RN-08 a RN-12 | INT-01, INT-02; API de vigencia del Grupo 2 como integración adicional propuesta; INT-05 perfil IdP pendiente | ST-04, DS-04.01 a DS-04.17 | Parcial: stubs para Carné/Colecturía; contrato real pendiente |
| CU-04 Registrar devolución | RF-26, RF-27, RF-28; RN-01, RN-02, RN-03, RN-13, RN-14 | INT-03, INT-04 | ST-10, DS-10.01 a DS-10.15 | Parcial: stub Colecturía/Mensajería y trabajo de reintento/operación pendiente |
| CU-05 Iniciar sesión / cerrar sesión | RF-05; controles de autenticación y cierre/revocación descritos en Etapa 2 | INT-01 OIDC/IdP | ST-02, DS-02.01 a DS-02.09; PNF-06 verifica revocación entre nodos | Parcial: modo stub local preparado; OIDC real bloqueado por configuración faltante de Grupos 1/3 |

## Recuento de automatización preparada

- 74 tests `node:test`/Supertest en `backend/tests/st-suites.test.js` (incluye casos adicionales para INT-08 y escenarios de fallo).
- Los CSV `tests/ST-*_datasets.csv` conservan los 66 datasets de Etapa 2 para las cinco suites del núcleo. Los 65 datasets funcionales están referenciados en las pruebas automatizadas; DS-01.11 es de infraestructura y se cubre con PNF-02.
- Cada test de la suite llama a `resetSeed()` en `beforeEach`, que borra y vuelve a cargar los datos sintéticos con el usuario `biblioteca_seed`. Este usuario solo está disponible en el contenedor temporal `test-runner`, no en los Nodos de Aplicación.
- La existencia del test en código no equivale a PASS. Los resultados deben obtenerse en el equipo del grupo con `docker compose run --rm test-runner npm run test:st` y anexarse después.

## Pruebas no funcionales

| Protocolo | Script | Escenario / criterio | Estado |
|---|---|---|---|
| PNF-01 | `tests/pnf/pnf-01-concurrency.js` | 10 solicitudes simultáneas al mismo ejemplar por Nginx; exactamente un préstamo creado y nueve conflictos; al menos dos nodos observados | Script preparado; ejecutar y adjuntar `evidence/runtime/PNF-01.json` |
| PNF-06 | `tests/pnf/pnf-06-revocation.js` | Logout en Nodo 1; reutilizar inmediatamente el mismo token en Nodo 2 y exigir 401 `TOKEN_REVOKED` | Script preparado; ejecutar y adjuntar `evidence/runtime/PNF-06.json` |
| PNF-02 | `tests/pnf/pnf-02-failover.js` | Detener Nodo 1; Nginx debe seguir atendiendo `/api/v1/health` desde nodos activos; iniciar Nodo 1 al finalizar | Script preparado; ejecutar y adjuntar `evidence/runtime/PNF-02.json` |

## Diferidos

Se declararán diferidos los RF/CU/RNF/PNF que no pertenezcan al núcleo según la guía: CU-06 a CU-12 (salvo dependencias técnicas necesarias), INT-09, PNF-03, PNF-04, PNF-05, manuales completos, instalador y HTTPS con CA interna. Confirmar los rangos exactos con la matriz final aprobada en Etapa 2 antes de cerrar el informe.
