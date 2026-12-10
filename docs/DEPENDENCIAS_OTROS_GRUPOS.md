# Integraciones y dependencias entre grupos

Esta tabla separa responsabilidades. Grupo 4 implementa Biblioteca; no implementa IdP, Carné, Colecturía ni Mensajería.

| Contraparte | Interfaz de Biblioteca | Qué debe entregar/confirmar | Estado al generar este paquete |
|---|---|---|---|
| Grupos 1 y 3 | INT-01 autenticación institucional OIDC; INT-05 perfil/estado institucional | Issuer y discovery (`.well-known/openid-configuration`), URLs authorization/token/JWKS/UserInfo, client_id/secret, audience, scopes, claims (`sub`, `institutional_id`, roles, tipo, status), política `jti`/exp, callback permitido, ambientes de prueba, infraestructura/servidores, VLAN/VPN, IP estática, DNS y certificados. | ZIP recibido describe servicios de cuentas/catálogos, pero OIDC/login sigue pendiente o como placeholder. No hay datos OIDC de despliegue ni registro de cliente. Mantener el stub hasta recibirlos; esto bloquea el cierre de autenticación institucional, no las pruebas locales del núcleo. |
| Grupo 2 — Carné | INT-08 API ofrecida de multas; además API de vigencia de carné que Grupo 2 ofrece a Biblioteca | Confirmar contrato final de consulta de multas y emitir credencial de servicio para consultar la vigencia de carné; compartir CA y gestionar credenciales por canal privado, fuera del repositorio. | E2E INT-08 completada: `EST-001` solvente, `EST-002` con multa e identificador desconocido 404 fail-closed; la API de vigencia `EM26001` y TLS se verificaron. La documentación recibida identifica `https://10.77.2.10:9443` para la API de carné, mientras la verificación de la rama actual registra el servicio publicado por VPN en `10.77.4.10:9443`; confirmar con Grupo 2 la URL vigente antes de integrar. La API de Biblioteca ofrece `GET /api/v1/multas?identificador=...` y conserva `POST /api/v1/integraciones/multas/consulta` de Etapa 2. Credenciales y CA permanecen fuera del repo; confirmar formalmente el mecanismo de credencial de servicio. No confundir los IDs INT de la matriz del Grupo 2 con los de Grupo 4. |
| Grupo 5 — Colecturía / Recaudación | INT-02 consulta de solvencia; INT-03 registro de multa por retraso | Base URL/host y puerto VPN, rutas/métodos, JSON exacto y semántica de `solvente`, autenticación M2M, respuesta de registro (`fine_id`, monto, estado), idempotencia, límites de timeout/reintentos y datos/ventana para E2E. | No hay contrato real confirmado ni comunicación iniciada. Ambos adaptadores siguen en stub; es el siguiente grupo prioritario porque bloquea los pre-chequeos de reserva/préstamo y el registro de multas al devolver. Biblioteca no debe calcular ni confirmar una multa antes del acuse de Colecturía. |
| Grupo 6 — Proceso de Grado | Ninguna interfaz directa de Biblioteca está descrita en la ficha del proyecto; su proceso consulta estado/calidad y solvencia en los sistemas de Registro de Personas y Colecturía. | Solo confirmar con G6 si su contrato requiere una interfaz de Biblioteca no descrita en la ficha. Si necesitan solvencia, la dependencia indicada en el enunciado es Colecturía, Grupo 5. | No hay conexión directa necesaria según la asignación publicada. No bloquea el núcleo de Biblioteca; verificar si el docente aprobó cambios de alcance antes de crear otra API. |
| Grupo 7 — Mensajería Interna | INT-04 solicitud de notificación | Configurar la credencial real en `.env` fuera de Git; activar `MESSAGING_MODE=http`; hacer envío controlado y confirmar recepción, acuse, deduplicación y job de avisos de vencimiento. | Contrato publicado y compatible con `messaging.adapter.js`: `POST https://10.77.7.70:9443/api/v1/integracion/notificaciones`, Bearer o `X-API-Key`, JSON `{destinatarios, asunto, cuerpo}`, `Idempotency-Key`, HTTP 201/200 con `accepted` e `id_mensaje`/`message_id`. VR24001 y `vr24001@ues.edu.sv` son destinatarios equivalentes y VR24001 fue aceptado en validación del endpoint. Conectividad TCP/TLS comprobada; falta obtener el secreto por canal privado, configurar `.env`, activar el modo HTTP y confirmar envío y recepción en el buzón. |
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
