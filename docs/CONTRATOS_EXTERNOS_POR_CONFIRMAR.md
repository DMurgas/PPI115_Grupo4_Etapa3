# Registro de contratos de interfaces externas (INT)

**Regla de trazabilidad:** se conservan los identificadores de Etapa 1. Las rutas, verbos y payloads que dependen de otros sistemas no se consideran aprobados hasta contar con la especificación de la contraparte. Este archivo separa la propuesta de Biblioteca de los datos contractuales que solo puede confirmar el sistema externo.

| ID Etapa 1 | Contraparte | Rol de Biblioteca | Alcance respaldado por Etapa 1 | Datos de diseño que faltan confirmar |
|---|---|---|---|---|
| INT-01 | Proveedor de Identidad institucional / Keycloak | Consume | Autenticación e identidad institucional mediante OIDC/OAuth2. | Configuración del cliente `grupo-04-app`, flujo, callback, scopes, endpoints y CA entregados por Grupo 1/3. Falta conservar evidencia de un E2E real y monitorear la vigencia de la CA. |
| INT-02 | Colecturía | Consume | Consulta de solvencia del estudiante; no se consulta solvencia de docentes. | **Contrato Grupo 5 confirmado y GET E2E validado desde Biblioteca:** `GET /api/v1/integraciones/solvencia/{identificador}`, `X-API-Key`, respuesta `solvente`, `totalDeuda`, `rubros`. CA raíz instalada y TLS validado. BIBTEST001 y BIBTEST002 respondieron 200 solventes; BIBTEST003 respondió 200 insolvente con una multa pendiente. |
| INT-03 | Colecturía | Consume | Envío de información de multa de devolución tardía; Colecturía calcula/registra el importe oficial. | **Contrato Grupo 5 confirmado:** `POST /api/v1/integraciones/biblioteca/multas`, `X-API-Key`, `Idempotency-Key`, cuerpo con identificador, calidad, días de retraso y referencia del préstamo; respuesta con ID, monto y estado. Se activa al devolver un préstamo atrasado; falta ejecutar una prueba POST controlada. |
| INT-04 | Mensajería Interna (Grupo 7) | Consume | Solicitud de notificaciones asociadas a reservas y avisos de vencimiento. | **Contrato actualizado e implementado:** `POST /api/v1/integracion/notificaciones`, Bearer o `X-API-Key`, cuerpo con `origen`, `destinatarios`, `asunto`, `cuerpo`, `clave_idempotencia` y header `Idempotency-Key`. Health/TLS funcionan; búsqueda no encuentra el destinatario de prueba ni la cuenta institucional. Falta que Grupo 7 los registre/indique un destino activo y confirmar aceptación/recepción. |
| INT-05 | Proveedor de Identidad institucional | Consume | Consulta de perfil, estado, roles y atributos autorizados en la medida en que IdP los exponga. | UserInfo y claims configurados. Grupo 1/3 confirmó que `institutional_id` está activo con `profile`; falta probar el valor real y registrar evidencia. Se exige igualdad de `sub` con el ID token y el vínculo sigue siendo `issuer + sub`. La vigencia de carné de Grupo 2 no sustituye este perfil. |
| INT-08 | Sistema de emisión/renovación de carné (Grupo 2) | Ofrece Biblioteca | Consulta de multas bibliotecarias pendientes por cliente consumidor autorizado; no calcula ni modifica multas. | **E2E con Grupo 2 completada** para solvente, multa e inexistente 404 fail-closed. Se mantiene `GET /api/v1/multas?identificador=...` con Bearer de servicio y respuesta `{solvente,multas}`, junto con POST de compatibilidad de Etapa 2. Falta registrar el cambio de OAuth2 client credentials a token de servicio precompartido y cerrar su aprobación e identificador final con docente. |
| INT-09 | Editoriales/proveedores bibliográficos | Ofrece y consume según operación | Intercambio de catálogos disponibles y datos de facturas. | Contrato por contraparte: estándar/formato, transporte, autenticación, método/ruta, campos, acuse, idempotencia, timeout, reintentos y operación en Intranet. |

## Integración adicional de vigencia del carné (propuesta de Etapa 3)

La API `GET /api/v1/carnes/{codigo}/vigencia` del Grupo 2 no es INT-05. La Etapa 1 de Biblioteca asigna INT-05 al perfil institucional del IdP. Se consume por un adaptador separado y se propone solicitar al docente/contraparte un identificador nuevo (p. ej. INT-10), sin sustituir ni renumerar INT-05.

## Comportamiento de diseño en Intranet

- INT-01 e INT-05: usar el proveedor institucional de identidad disponible dentro de la red privada. La guía pide proveedor de identidad local en el escenario aislado; la ubicación y operación real deben confirmar los responsables de IdP/infraestructura.
- INT-02: si no hay consulta válida de solvencia, Biblioteca no presume que el estudiante está solvente. Rechaza o deja pendiente según la regla funcional y la decisión operativa formal.
- INT-03: no declara una multa como registrada hasta recibir confirmación de Colecturía. Una operación diferida solo podrá usarse si el contrato lo admite; si no, registrar fallo controlado y no duplicar envíos.
- INT-04: una reserva o devolución ya persistida no se revierte por falla de Mensajería. Se conserva el evento local de notificación pendiente/fallida y se reintenta solo con política acordada.
- INT-08: la API ofrecida debe estar disponible en la red interna para el consumidor institucional autorizado; la conectividad y credenciales del consumidor deben verificarse.
- INT-09: queda como `PENDIENTE DE DEFINICIÓN` hasta recibir un acuerdo formal. No se presupone stub, cola ni acceso de Internet.

## Catálogo de errores propuesto para APIs propias

| HTTP | `error_code` sugerido | Uso |
|---:|---|---|
| 400 | `INVALID_REQUEST` | JSON, tipo o formato incorrecto. |
| 401 | `TOKEN_MISSING`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `TOKEN_REVOKED` | Falta o invalidez de autenticación. |
| 403 | `INSUFFICIENT_ROLE`, `CLIENT_NOT_ALLOWED` | Identidad válida sin permiso. |
| 404 | `RESOURCE_NOT_FOUND` | Recurso interno no encontrado. |
| 409 | `RESOURCE_CONFLICT`, `DUPLICATE_OPERATION` | Estado incompatible o duplicidad. |
| 422 | `BUSINESS_RULE_VIOLATION` | Incumplimiento de RN. |
| 429 | `RATE_LIMIT_EXCEEDED` | Limitación de solicitudes. |
| 502 | `UPSTREAM_INVALID_RESPONSE` | Respuesta externa inválida. |
| 503 | `DEPENDENCY_UNAVAILABLE` | Dependencia no disponible. |
| 504 | `UPSTREAM_TIMEOUT` | Tiempo de espera externo agotado. |

## Política de tiempos de espera y reintentos

`.env.example` utiliza `HTTP_TIMEOUT_MS=5000`, `HTTP_RETRY_ATTEMPTS=1` y `HTTP_RETRY_POST_WITH_IDEMPOTENCY=false`. GET puede reintentarse ante errores de red/timeout/5xx; 4xx nunca se reintenta. POST permanece sin reintento hasta que la contraparte confirme deduplicación mediante clave de idempotencia. Estos valores son configuración inicial, no SLA aprobado.

**Estado:** INT-08 ya tuvo E2E con Grupo 2; queda registrar y cerrar la aprobación del mecanismo de credencial. INT-04 tiene contrato técnico publicado y compatible con el adaptador de Biblioteca, pero falta configurar el secreto y confirmar envío/recepción real. INT-01/05 esperan datos de Grupos 1/3; INT-02/03 esperan contrato de Grupo 5. INT-09 permanece diferible según el alcance de Etapa 3.
