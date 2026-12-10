# Integraciones y dependencias entre grupos

Esta tabla separa responsabilidades. Grupo 4 implementa Biblioteca; no implementa IdP, Carné, Colecturía ni Mensajería.

| Contraparte | Interfaz de Biblioteca | Qué debe entregar/confirmar | Estado al generar este paquete |
|---|---|---|---|
| Grupos 1 y 3 | INT-01 autenticación institucional OIDC; INT-05 perfil/estado institucional | Issuer y discovery, URLs authorization/token/JWKS/userinfo, client_id/secret, audience, scopes, claims, callback, ambientes de prueba y certificados. | Pendiente de respuesta/registro de cliente. La app debe permanecer en stub local hasta validar el flujo OIDC. Bloquea el cierre de autenticación institucional, no las pruebas locales del núcleo. |
| Grupo 2 — Carné | API de vigencia que consume Biblioteca; Biblioteca ofrece consulta de multas (INT-08 de nuestra matriz) | Confirmación de mantenimiento del servicio y rotación por canal privado si se filtra la credencial. | E2E INT-02 de su lado completada: `EST-001` solvente, `EST-002` con multa y desconocido 404 fail-closed. API de vigencia `EM26001` y TLS se verificaron. El servicio está publicado por VPN en `10.77.4.10:9443`; credenciales y CA permanecen fuera del repo. No confundir los IDs INT de la matriz del Grupo 2 con los de Grupo 4. |
| Grupo 5 — Colecturía / Recaudación | INT-02 consulta de solvencia; INT-03 registro de multa por retraso | URL/host y puerto VPN; rutas/métodos; JSON exacto y semántica de `solvente`; auth M2M; respuesta de registro (`fine_id`, monto, estado); clave de idempotencia, límites de timeout/reintentos; datos de prueba solvente/insolvente y ventana para E2E. | No hay contrato recibido ni comunicación iniciada. Ambos adaptadores siguen en `stub`; es el siguiente grupo prioritario porque bloquea los pre-chequeos de reserva/préstamo y el registro de multas al devolver. Biblioteca no debe calcular ni confirmar una multa antes del acuse de Colecturía. |
| Grupo 6 — Proceso de Grado | Ninguna interfaz directa de Biblioteca está descrita en la ficha del proyecto; su proceso consulta estado/calidad y solvencia en los sistemas de Registro de Personas y Colecturía. | Solo confirmar con G6 si su contrato requiere una interfaz de Biblioteca no descrita en la ficha. Si necesitan solvencia, la dependencia indicada en el enunciado es Colecturía, Grupo 5. | No hay conexión directa necesaria según la asignación publicada. No bloquea el núcleo de Biblioteca; verificar si el docente aprobó cambios de alcance antes de crear otra API. |
| Grupo 7 — Mensajería Interna | INT-04 solicitud de notificación | Configurar la credencial real en `.env` fuera de Git; activar `MESSAGING_MODE=http`; hacer envío controlado, confirmar recepción del correo/mensaje, acuse, deduplicación y job de avisos de vencimiento. | Contrato publicado: `POST /api/v1/integracion/notificaciones` en `10.77.7.70:9443`, bearer o `X-API-Key`, payload con destinatarios/asunto/cuerpo e `Idempotency-Key`; TLS/alcance de red documentados y VR24001 fue aceptado en validación del endpoint. Falta prueba de envío desde Biblioteca y recepción final. |
| Editoriales/proveedores | INT-09 | estándar, formato, endpoint/transport, credencial, catálogo/facturas, acuses y reintentos. | Fuera del núcleo 3/4 CU; diferible según la guía Etapa 3. |

## Diferencia de identificación que no se debe ocultar

La Etapa 1 del Grupo 4 define INT-05 como consulta de perfil/estado/roles del Proveedor de Identidad. La API `/api/v1/carnes/{codigo}/vigencia` compartida por Grupo 2 es un servicio de carné diferente. Este paquete la consume como **integración adicional propuesta**, sin renombrarla como INT-05 ni borrar el contrato de perfil del IdP. El grupo debe aprobar la asignación de identificador (p. ej. INT-10) y documentar la decisión en la bitácora antes de entregar.

La API del Grupo 2 que devuelve vigencia necesita un `CARD_API_TOKEN` de Grupo 2 y su CA mkcert. La CA se monta en `/run/certs` y la verificación TLS queda activada; no usar `rejectUnauthorized:false` ni `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## Direccionamiento

La interfaz VPN de Grupo 4 está configurada con IP estática `10.77.4.10/24`; Nginx VPN publica HTTPS por el puerto `9443`. La reserva de IP fue comunicada al ecosistema. La publicación local no prueba por sí sola el acceso desde cada estación VPN: comprobar DNS, ruta, firewall y handshake TLS desde un cliente de otro grupo.

## Credenciales

- No pegar `svc_*`, client secrets, API keys, certificados privados ni `.env` en el chat, informe ni repositorio.
- Usar canal privado acordado entre grupos.
- Guardar secretos solo en `.env` no versionado y generar placeholders en `.env.example`.
- Entregar al Grupo 2 el valor de `G2_SERVICE_TOKEN` generado en `.env` por un canal privado, después de confirmar el contrato y la autorización.


### Dirección de las credenciales M2M con Grupo 2

- `CARD_API_TOKEN`: credencial que el Grupo 2 emite para que **Biblioteca consuma** su API de vigencia.
- `G2_SERVICE_TOKEN`: credencial que **Grupo 4 genera** (el script crea `svc_biblioteca_<sufijo>`) para que el Grupo 2 consuma la API INT-08 de Biblioteca. Compartirla con Grupo 2 por canal privado; no incluir el valor en el repositorio ni en el informe.
