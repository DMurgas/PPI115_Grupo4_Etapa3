# Integración INT-04 — Mensajería Interna (Grupo 7)

## Contrato confirmado
- Base URL: https://10.77.7.70:9443
- Healthcheck: GET /api/v1/health (sin token)
- Envío: POST /api/v1/integracion/notificaciones
- Autenticación: Authorization: Bearer EXTERNAL_API_KEY. También se admite X-API-Key; Biblioteca usa Bearer.
- Certificado CA: certs/ues-mensajeria.crt, montado en nodos como /run/certs/ues-mensajeria.crt.
- Idempotencia: Idempotency-Key.
- Payload: JSON con `origen: "BIBLIOTECA"`, destinatarios (1–50), asunto (1–150), cuerpo (1–10000) y `clave_idempotencia` en el cuerpo. También se envía `Idempotency-Key` en el header.
- Destinatarios: correo institucional, identificador externo, id_usuario o idp_id; cada uno debe existir y estar activo. `GET /api/v1/integracion/usuarios/buscar?q=...` permite confirmar el alta.
- Grupo 7 documenta `VR24001` o `vr24001@ues.edu.sv` como destinatario de prueba; su presencia se debe verificar en el entorno activo.

## Respuestas
- HTTP 201: nuevo mensaje aceptado.
- HTTP 200: reintento deduplicado aceptado, sin duplicar.
- Si el cuerpo incluye `accepted`, Biblioteca respeta ese valor; si no, una respuesta HTTP 2xx se considera aceptada según el contrato.
- Errores documentados: 401 autenticación; 415 Content-Type; 422 campos/destinatario; 409 conflicto de idempotencia; 503 indisponibilidad.

## Compatibilidad con el código actual
- messaging.adapter.js usa POST y envía origen, destinatarios, asunto, cuerpo y clave de idempotencia en el cuerpo.
- http-client.js ya agrega Authorization Bearer, Idempotency-Key y X-Correlation-ID, y usa CA personalizada con rejectUnauthorized=true.
- Axios trata HTTP 200 y 201 como respuestas exitosas.
- notification.service.js guarda PENDING/ACCEPTED/FAILED y message_id.
- reservation.service.js notifica después de confirmar la reserva.
- overdue-notifications.service.js usa LOAN_OVERDUE:<loan_id> como clave idempotente.
- El adaptador normaliza `id_mensaje` o `message_id` como identificador externo.

## Configuración local
El mensaje del Grupo 7 contiene el marcador EXTERNAL_API_KEY, no el valor real. Solicitar la clave por canal privado y guardarla solo en .env local, nunca en GitHub, documentación o capturas.

    MESSAGING_MODE=http
    MESSAGING_BASE_URL=https://10.77.7.70:9443
    MESSAGING_SEND_PATH=/api/v1/integracion/notificaciones
    MESSAGING_API_TOKEN=VALOR_REAL_DE_EXTERNAL_API_KEY
    MESSAGING_CA_CERT_PATH=/run/certs/ues-mensajeria.crt

Después de modificar .env, regenerar .env.runtime sin sobrescribir .env:

    ./infrastructure/scripts/init-local.sh

Recrear solo los nodos para aplicar el archivo de entorno actualizado:

    docker compose up -d --force-recreate app1 app2 app3

No borrar volúmenes ni reiniciar MariaDB. Docker Compose monta ./certs en /run/certs:ro.

## Evidencia de conectividad obtenida
- Test-NetConnection 10.77.7.70 -Port 9443: TcpTestSucceeded=True.
- curl con --cacert certs/ues-mensajeria.crt contra https://10.77.7.70:9443/ devolvió HTTP 200.
- Esto prueba conectividad TCP y TLS a la raíz, no el envío de un mensaje.

## Plan de prueba
### Confirmación de reserva
1. Mantener AUTH_MODE=stub, CARD_API_MODE=stub y COLECTURIA_MODE=stub para el estudiante sintético VR24001.
2. Configurar MESSAGING_MODE=http y la clave real en .env.
3. El usuario ya reservó un material en modo stub. No repetir el mismo material si la reserva sigue activa; usar otro material con ejemplar disponible.
4. Reservar desde la UI con VR24001.
5. La aplicación debe devolver notification_status=ACCEPTED si Grupo 7 responde accepted=true.
6. Revisar notification_events y external_integration_events, y guardar el external_message_id.
7. Comprobar el buzón vr24001@ues.edu.sv. accepted=true demuestra aceptación/creación en el API, no necesariamente entrega; verificar el buzón.

### Aviso por préstamo vencido
1. Crear un préstamo local válido para VR24001 mediante una sesión de bibliotecario y los stubs de carné/solvencia.
2. Ajustar due_at a fecha pasada solo en ese préstamo de prueba.
3. Ejecutar: docker compose exec -T app1 node src/jobs/overdue-notifications.js
4. Confirmar accepted=true y message_id; revisar notification_events y el buzón.
5. Ejecutar el job de nuevo y comprobar que LOAN_OVERDUE:<loan_id> no duplica el mensaje.

## Estado
El contrato actualizado ya está implementado. La búsqueda en el entorno activo no encontró `VR24001` ni la cuenta institucional probada; el POST anterior dio HTTP 422. Grupo 7 debe registrar esos destinatarios o indicar uno activo antes de confirmar un envío real. Recepción en buzón y job de vencimiento aún no probados. No marcar PASS sin respuesta aceptada, bitácora local y comprobación del buzón.
