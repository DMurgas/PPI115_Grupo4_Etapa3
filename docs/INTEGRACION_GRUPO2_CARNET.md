# Integración con API de Carné — Grupo 2

## Estado y datos confirmados

El Grupo 2 confirmó que su servicio de vigencia de carnés está disponible en la VPN UES HUB_GRUPO2. La base oficial ahora usa el dominio público con TLS confiable:

- Base URL oficial: `https://registro.campus.dpdns.org:8443/api/v1`.
- Base URL directa alternativa por VPN: `https://10.77.2.10:9443/api/v1` (requiere la CA de desarrollo del Grupo 2).
- Método y ruta: `GET /carnes/{codigo}/vigencia`.
- URL completa oficial de ejemplo: `https://registro.campus.dpdns.org:8443/api/v1/carnes/EM26001/vigencia`.
- Header obligatorio: `Authorization: Bearer <CARD_API_TOKEN>`.
- Credencial emitida para Biblioteca: token de entorno de pruebas. Guardarlo exclusivamente en `.env.runtime` local; nunca en Git, documentación, capturas ni tickets.
- Certificado CA público: `deploy/certs/mkcert-rootCA.pem` en el repositorio del Grupo 2.
- Carné de prueba: `EM26001`, estado `EMITIDO`, vigente hasta `2027-10-03`.

El Grupo 2 también ofrece `GET /carnes/{codigo}/verificacion`, cuya respuesta incluye `titular.identificador` y `titular.tipo`. Biblioteca compara esos valores con la identidad institucional OIDC antes de permitir una vinculación; no asocia usuarios por similitud de nombre ni por el código del carné.

## Contrato de respuesta confirmado por Grupo 2

Ejemplo informado para `EM26001`:

```json
{
  "codigo": "EM26001",
  "estado": "EMITIDO",
  "vigente": true,
  "existe": true,
  "estado_institucional": "ACTIVO",
  "tipo_titular": "EMPLEADO",
  "fecha_emision": "2026-10-03",
  "fecha_vencimiento": "2027-10-03"
}
```

El adaptador de Biblioteca valida los campos `codigo`, `estado`, `vigente`, `fecha_emision` y `fecha_vencimiento`. Si viene el campo adicional `existe`, exige que sea `true`; los campos `estado_institucional` y `tipo_titular` se aceptan y conservan sin sustituir la regla acordada: **solo se continúa cuando `vigente === true` y `estado === "EMITIDO"`**. La política de Biblioteca también calcula los días restantes y exige al menos 15 días para préstamos externos.

**Alcance del carné `EM26001`:** el Grupo 2 lo identifica como `EMPLEADO`. En Biblioteca, `validateUserEligibility()` permite reservas/préstamos únicamente para `ESTUDIANTE` y `DOCENTE`, y rechaza otros tipos antes de invocar el adaptador. Por eso `EM26001` sirve para una prueba directa del contrato del Grupo 2 y del adaptador, pero no para completar un flujo de préstamo. Para probar el flujo funcional completo, pedir al Grupo 2 un carné vigente de estudiante o docente y asociarlo al usuario sintético correspondiente en la base local.

## Configuración local

1. Para la URL oficial DNS no se necesita una CA privada. Si se usa la IP directa, descargar la CA pública de desarrollo desde el repositorio del Grupo 2: [mkcert-rootCA.pem](https://github.com/SebasHdez2006/proyecto-tpi-2026/blob/main/deploy/certs/mkcert-rootCA.pem). Desde PowerShell, situado en la raíz del proyecto, también se puede hacer así:

   ```powershell
   New-Item -ItemType Directory -Force .\\certs | Out-Null
   Invoke-WebRequest -Uri "https://raw.githubusercontent.com/SebasHdez2006/proyecto-tpi-2026/main/deploy/certs/mkcert-rootCA.pem" -OutFile ".\\certs\\grupo2-mkcert-ca.pem"
   ```

2. Si se usa la IP directa, guardar la CA localmente como `certs/grupo2-mkcert-ca.pem`. La carpeta `certs/` está excluida de Git y ya se monta en los contenedores como `/run/certs`.
3. En el archivo local `.env`, configurar:

```dotenv
CARD_API_MODE=http
CARD_API_BASE_URL=https://registro.campus.dpdns.org:8443/api/v1
CARD_API_TOKEN=PEGAR_TOKEN_DE_PRUEBA_SOLO_EN_ENV_LOCAL
CARD_API_PATH_TEMPLATE=/carnes/{codigo}/vigencia
CARD_API_VERIFY_PATH_TEMPLATE=/carnes/{codigo}/verificacion
CARD_CA_CERT_PATH=
```

Para conexión por IP directa, usar `CARD_API_BASE_URL=https://10.77.2.10:9443/api/v1` y `CARD_CA_CERT_PATH=/run/certs/grupo2-mkcert-ca.pem`. La combinación de base URL y plantilla debe conservar el prefijo `/api/v1` una sola vez. El token de servicio no debe copiarse a `.env.example`, README, código fuente o GitHub.

Después de cambiar `.env`, ejecutar `./infrastructure/scripts/init-local.sh` para regenerar `.env.runtime` y `.env.testing` sin sobrescribir el `.env` existente. El script conserva los secretos locales y no muestra sus valores. No es necesario regenerar el volumen de MariaDB ni borrar datos.

## Requisitos de conectividad y TLS

- La computadora donde corre Docker debe estar conectada a la VPN UES HUB_GRUPO2.
- El cliente Node.js usa `rejectUnauthorized: true`; la CA debe estar instalada en `certs/grupo2-mkcert-ca.pem`.
- No usar `NODE_TLS_REJECT_UNAUTHORIZED=0`, `curl -k` como configuración de aplicación ni desactivar la validación TLS.
- El adaptador usa timeout de 5 segundos por defecto y reintento acotado solo para fallos de red/timeout/5xx. No reintenta 4xx.
- Respuesta esperada para `EM26001`: HTTP 200 y `vigente: true`.
- Casos negativos confirmados por Grupo 2: código inexistente → HTTP 404; falta de header de autorización → HTTP 401.

## Revalidación de endpoints

En una prueba de lectura desde el backend de Biblioteca, tanto `/verificacion` como `/vigencia` respondieron HTTP 200 para los carnés de prueba recibidos recientemente. El carné de docente coincidió con el identificador institucional informado y figura vigente. El carné de estudiante también figura vigente, pero `/verificacion` devolvió un identificador institucional distinto del informado por Grupo 2 para esa prueba. Biblioteca debe rechazar la vinculación hasta que Grupo 2 corrija la asociación o confirme el identificador esperado. El despliegue de defensa permanece en `CARD_API_MODE=stub`; las consultas anteriores fueron un smoke test directo y no activaron el bloqueo por carné en reservas.

## Relación entre identidad institucional y código del carné

El identificador institucional (`users.institutional_id`) no debe asumirse igual al código impreso/QR del carné (`users.card_code`). El endpoint requiere el valor de `card_code`. Si es nulo, Biblioteca rechaza la operación con `CARD_CODE_NOT_REGISTERED` sin llamar al servicio externo.

## Regla de decisión

- `vigente=true` y `estado=EMITIDO`: el carné puede continuar a las demás reglas de Biblioteca.
- No vigente, vencido, anulado o sustituido: reserva/préstamo rechazado.
- Para préstamo `EXTERNAL`: menos de 15 días de vigencia se rechaza; 15 días exactos se permite.
- La validación de 15 días se aplica en Servicios de Dominio de Biblioteca, no en el Grupo 2.

## Identificadores de integración

El Grupo 2 denomina a su endpoint de vigencia `INT-08` dentro de su propia documentación. Ese identificador pertenece a la matriz del Grupo 2 y no reemplaza los identificadores de integración aprobados para Biblioteca en sus Etapas 1/2. Biblioteca mantiene esta conexión como integración externa de carné adicional propuesta; confirmar su ID formal con el docente/equipo antes de cerrar la trazabilidad.

La consulta de vigencia de carnés es distinta de INT-05 (perfil institucional del IdP) de la Etapa 1 de Grupo 4. La aprobación del identificador formal en la matriz de Biblioteca sigue pendiente.

## API de multas que Grupo 2 consumirá desde Biblioteca (INT-02)

- Ruta: `GET /api/v1/multas?identificador={id}`.
- Header: `Authorization: Bearer <G2_SERVICE_TOKEN>`.
- Respuesta: `{"solvente":false,"multas":[{"concepto":"...","monto":5.0}]}`.
- `G2_SERVICE_TOKEN` se genera localmente mediante `init-local.sh`; enviarlo al Grupo 2 por canal privado cuando Biblioteca esté publicado por VPN y con HTTPS válido.
- No compartir localhost ni llamar a esta ruta por HTTP en una red compartida. La integración autenticada entrante requiere TLS validado por el Grupo 2.
- Se conserva además el POST de Etapa 2 `/api/v1/integraciones/multas/consulta`.

## Política de reintentos del Adaptador Externo

La conexión HTTP tiene timeout configurable (`HTTP_TIMEOUT_MS=5000` por defecto) y reintentos acotados (`HTTP_RETRY_ATTEMPTS`) para errores de red/timeout/5xx. Nunca reintenta 4xx. GET se considera idempotente; POST solo se reintenta si lleva `Idempotency-Key` y `X-Correlation-ID`, y únicamente cuando `HTTP_RETRY_POST_WITH_IDEMPOTENCY=true` después de confirmar deduplicación en la contraparte. Por defecto permanece desactivado.
