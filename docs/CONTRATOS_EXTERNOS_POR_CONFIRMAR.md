# Registro de contratos de interfaces externas (INT)

**Regla de trazabilidad:** se conservan los identificadores de Etapa 1. Las rutas, verbos y payloads que dependen de otros sistemas no se consideran aprobados hasta contar con la especificación de la contraparte. Este archivo separa la propuesta de Biblioteca de los datos contractuales que solo puede confirmar el sistema externo.

| ID Etapa 1 | Contraparte | Rol de Biblioteca | Alcance respaldado por Etapa 1 | Datos de diseño que faltan confirmar |
|---|---|---|---|---|
| INT-01 | Proveedor de Identidad institucional / Keycloak | Consume | Autenticación e identidad institucional mediante OIDC/OAuth2. | Issuer, client_id, flujo admitido, audience, scopes, JWKS/discovery, logout y revocación. |
| INT-02 | Colecturía | Consume | Consulta de solvencia del estudiante; no se consulta solvencia de docentes. | Método/ruta, campos request/response, semántica de solvencia, autenticación, timeout, reintentos, códigos y modo Intranet. |
| INT-03 | Colecturía | Consume | Envío de información de multa de devolución tardía; Colecturía calcula/registra el importe oficial. | Método/ruta, campos de identidad, calidad institucional, días de retraso y referencia del préstamo, confirmación/ID de multa, monto y estado, autenticación, timeout y reintentos. |
| INT-04 | Mensajería Interna (Grupo 7) | Consume | Solicitud de notificaciones asociadas a reservas y avisos de vencimiento. | Contrato confirmado: POST https://10.77.7.70:9443/api/v1/integracion/notificaciones; Bearer EXTERNAL_API_KEY; JSON {destinatarios, asunto, cuerpo}; respuestas HTTP 201/200 con accepted y message_id/id_mensaje; Idempotency-Key; errores 401/415/422/409/503. Pendiente obtener secreto en .env local y probar envío real. |
| INT-05 | Proveedor de Identidad institucional | Consume | Consulta de perfil, estado, roles y atributos autorizados en la medida en que IdP los exponga. | Endpoint real (p. ej. UserInfo o endpoint institucional), claims, scopes, mapeo de atributos y expiración de caché. |
| INT-08 | Sistema de emisión/renovación de carné (Grupo 2) | Ofrece Biblioteca | Consulta de multas bibliotecarias pendientes por cliente consumidor autorizado; no calcula ni modifica multas. | Grupo 2 pidió `GET /api/v1/multas?identificador=...` con `Authorization: Bearer svc_*` y JSON `{solvente,multas}`. Se conserva la ruta POST de Etapa 2 como compatibilidad, pero el cambio desde OAuth2 client credentials a token de servicio precompartido requiere aprobación formal. |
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

**Estado:** INT-04 tiene contrato técnico confirmado por Grupo 7 y compatible con el adaptador de Biblioteca; envío real pendiente de EXTERNAL_API_KEY y ejecución. INT-08 tiene contrato propuesto en openapi-biblioteca-propuesto.yaml. INT-01/02/03/05/09 siguen pendientes.
