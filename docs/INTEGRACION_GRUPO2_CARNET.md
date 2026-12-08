# Integración con API de Carné — Grupo 2

## API que consumirá Biblioteca

- Base URL informada por Grupo 2: `https://10.77.2.10:9443` (VPN).
- Ruta: `GET /api/v1/carnes/{codigo}/vigencia`.
- Header: `Authorization: Bearer <CARD_API_TOKEN>`.
- Respuesta relevante: `codigo`, `estado` (`EMITIDO`, `ANULADO`, `SUSTITUIDO`), `fecha_emision`, `fecha_vencimiento`, `vigente`.
- Timeout local: 5 segundos por defecto.
- TLS actual: certificado autofirmado de mkcert; Grupo 4 necesita la CA pública correspondiente para confiar sin desactivar verificación.

Configurar en `.env` cuando Grupo 2 entregue token y CA:

```dotenv
CARD_API_MODE=http
CARD_API_BASE_URL=https://10.77.2.10:9443
CARD_API_TOKEN=COLOCAR_EN_SECRETO_LOCAL
CARD_API_PATH_TEMPLATE=/api/v1/carnes/{codigo}/vigencia
CARD_CA_CERT_PATH=/run/certs/grupo2-mkcert-ca.pem
```

Copiar la CA de confianza a `certs/grupo2-mkcert-ca.pem` en el equipo del grupo. La carpeta `certs/` está excluida de Git. `init-local.sh` vuelve a generar `.env.runtime`/`.env.testing`; tras editar `.env`, ejecutar el script de nuevo para regenerarlos, sin cambiar ni mostrar secretos.

## Reglas que aplica Biblioteca

- `vigente=true` y `estado=EMITIDO`: el carné puede continuar a las demás reglas.
- No vigente, vencido, anulado o sustituido: reserva/préstamo rechazado.
- Para préstamo EXTERNAL: menos de 15 días de vigencia se rechaza; 15 días exactos se permite.
- La validación de 15 días se aplica en Servicios de Dominio de Biblioteca, no en la contraparte.

## Contrato de API que Grupo 2 consumirá desde Biblioteca

- Ruta: `GET /api/v1/multas?identificador={id}`.
- Header: `Authorization: Bearer <G2_SERVICE_TOKEN>`.
- Respuesta: `{"solvente":false,"multas":[{"concepto":"...","monto":5.0}]}`.
- Para probar localmente, `init-local.sh` genera `G2_SERVICE_TOKEN` con el formato `svc_biblioteca_<sufijo>` en `.env`.
- El valor se debe enviar al equipo del Grupo 2 por canal privado, después de confirmar el alcance y no debe incluirse en documentación/repositorio.
- Se conserva además el POST de Etapa 2 `/api/v1/integraciones/multas/consulta`.

La API de vigencia del carné del Grupo 2 es un servicio distinto de INT-05 (perfil institucional del IdP) de la Etapa 1 de Grupo 4. Aprobación de identificador adicional (p. ej. INT-10) pendiente.


## Política de reintentos del Adaptador Externo

La conexión HTTP tiene timeout configurable (5 s por defecto) y un reintento acotado para errores de red/timeout/5xx. Nunca reintenta 4xx. GET se considera idempotente; POST solo se reintenta si lleva `Idempotency-Key` y `X-Correlation-ID`, y únicamente cuando `HTTP_RETRY_POST_WITH_IDEMPOTENCY=true` después de confirmar que la contraparte deduplica esas claves. Por defecto permanece desactivado. Configuración: `HTTP_TIMEOUT_MS`, `HTTP_RETRY_ATTEMPTS` y `HTTP_RETRY_POST_WITH_IDEMPOTENCY`.
