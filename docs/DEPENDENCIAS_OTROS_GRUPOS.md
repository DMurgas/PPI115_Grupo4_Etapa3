# Integraciones y dependencias entre grupos

Esta tabla separa responsabilidades. Grupo 4 implementa Biblioteca; no implementa IdP, Carné, Colecturía ni Mensajería.

| Contraparte | Interfaz de Biblioteca | Qué debe entregar/confirmar | Estado al generar este paquete |
|---|---|---|---|
| Grupos 1 y 3 | INT-01 autenticación institucional OIDC; INT-05 perfil/estado institucional | issuer exacto, `.well-known/openid-configuration`, authorization/token/JWKS/userinfo URLs, client_id/secret, audience, scopes, claims (`sub`, `institutional_id`, roles, tipo, status), política `jti`/exp y callback permitido. También infraestructura/servidores, VLAN/VPN, IP estática y DNS/certificados. | ZIP recibido describe servicios de cuentas/catálogos; OIDC/login todavía aparece como pendiente/placeholder. No hay datos OIDC de despliegue ni client registration. Usar stub hasta recibirlo. |
| Grupo 2 | INT-08 API ofrecida de multas; además API de vigencia de carné que Grupo 2 ofrece a Biblioteca | emitir una credencial `svc_*` para que Grupo 4 consulte `/api/v1/carnes/{codigo}/vigencia`; compartir la CA mkcert. Confirmar contrato final de consulta de multas y enviar credencial de Biblioteca fuera de este repositorio/canal abierto. | API de carné documentada en `https://10.77.2.10:9443`; IP y rango `.11-.19` reservados a G2. La API de Biblioteca ofrece `GET /api/v1/multas?identificador=...` y conserva `POST /api/v1/integraciones/multas/consulta` de Etapa 2. Credencial real aún no recibida. |
| Grupo 5 — Colecturía | INT-02 consulta de solvencia; INT-03 registro de multa por retraso | Base URL por VPN, rutas, métodos, JSON exacto, auth M2M, semántica de solvencia, respuesta confirmada de registro de multa (`fine_id`, monto, estado), idempotencia y tiempos/reintentos. | Stub configurable. Sin contrato real confirmado. Biblioteca no calcula multas. |
| Grupo 7 — Mensajería Interna | INT-04 solicitud de notificación | Contrato recibido: POST https://10.77.7.70:9443/api/v1/integracion/notificaciones; Bearer EXTERNAL_API_KEY (o X-API-Key); JSON {destinatarios, asunto, cuerpo}; Idempotency-Key; HTTP 201/200; accepted y id_mensaje/message_id. VR24001 y vr24001@ues.edu.sv son destinatarios equivalentes. | Contrato confirmado y compatible con messaging.adapter.js. Conectividad TCP/TLS comprobada. Pendiente secreto por canal privado, .env local, activar MESSAGING_MODE=http y comprobar buzón. |
| Editoriales/proveedores | INT-09 | estándar, formato, endpoint/transport, credencial, catálogo/facturas, acuses y reintentos. | Fuera del núcleo 3/4 CU; diferible según la guía Etapa 3. |

## Diferencia de identificación que no se debe ocultar

La Etapa 1 del Grupo 4 define INT-05 como consulta de perfil/estado/roles del Proveedor de Identidad. La API `/api/v1/carnes/{codigo}/vigencia` compartida por Grupo 2 es un servicio de carné diferente. Este paquete la consume como **integración adicional propuesta**, sin renombrarla como INT-05 ni borrar el contrato de perfil del IdP. El grupo debe aprobar la asignación de identificador (p. ej. INT-10) y documentar la decisión en la bitácora antes de entregar.

La API del Grupo 2 que devuelve vigencia necesita un `CARD_API_TOKEN` de Grupo 2 y su CA mkcert. La CA se monta en `/run/certs` y la verificación TLS queda activada; no usar `rejectUnauthorized:false` ni `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## Direccionamiento

No se asigna todavía una IP para Grupo 4. La dirección `10.77.2.10` y `10.77.2.11–10.77.2.19` corresponden al Grupo 2 y no se deben reutilizar. Solicitar a Grupos 1/3/docente un bloque estático para G4 (según regla de direccionamiento del ecosistema) y actualizar Nginx, DNS y URL base cuando se confirme.

## Credenciales

- No pegar `svc_*`, client secrets, API keys, certificados privados ni `.env` en el chat, informe ni repositorio.
- Usar canal privado acordado entre grupos.
- Guardar secretos solo en `.env` no versionado y generar placeholders en `.env.example`.
- Entregar al Grupo 2 el valor de `G2_SERVICE_TOKEN` generado en `.env` por un canal privado, después de confirmar el contrato y la autorización.


### Dirección de las credenciales M2M con Grupo 2

- `CARD_API_TOKEN`: credencial que el Grupo 2 emite para que **Biblioteca consuma** su API de vigencia.
- `G2_SERVICE_TOKEN`: credencial que **Grupo 4 genera** (el script crea `svc_biblioteca_<sufijo>`) para que el Grupo 2 consuma la API INT-08 de Biblioteca. Compartirla con Grupo 2 por canal privado; no incluir el valor en el repositorio ni en el informe.
