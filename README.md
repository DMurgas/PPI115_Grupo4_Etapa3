# Sistema de Biblioteca Universitaria — PPI115 Grupo 4

Paquete de implementación inicial de Etapa 3 basado en los identificadores y diseños aprobados en Etapas 1 y 2.

## Levantar el laboratorio

1. Requisitos: Docker Engine/Desktop con Docker Compose v2 y Node.js 20+ en el equipo desde el que se ejecutan los protocolos PNF.
2. Generar secretos locales: `./infrastructure/scripts/init-local.sh`.
3. Levantar el sistema y cargar la semilla: `./infrastructure/scripts/up-local.sh`.
4. Abrir `http://localhost:8080`. Por defecto Nginx queda enlazado solo a loopback; para habilitar una prueba controlada por VPN, revisar `docs/DESPLIEGUE_VPN_PRUEBA.md`.

## Pruebas

- Ejecutar todas las suites principales: `docker compose run --rm test-runner npm run test:st`.
- Ejecutar una suite por separado: `docker compose run --rm test-runner npm run test:st01` (o `test:st02`, `test:st04`, `test:st07`, `test:st10`).
- Protocolos PNF desde el host, con Docker CLI y Node.js 20+: `cd backend && npm run test:pnf01`, `npm run test:pnf06`, `npm run test:pnf02`.
- Cada caso de las suites ST restaura el conjunto semilla determinista con una cuenta temporal separada.

## Seguridad y configuración

`init-local.sh` crea `.env`, `.env.runtime` y `.env.testing` con permisos 0600. Los nodos se levantan con `TESTING_ENABLED=false`; su imagen `runtime` no incluye las suites ni las utilidades CLI de reset/mint de tokens. La cuenta de fixtures y los scripts destructivos solo existen en la imagen temporal `test-runner`. Los Nodos de Aplicación usan `.env.runtime`, que no contiene la cuenta de pruebas ni la contraseña root. `.env.testing` se usa solo en el contenedor temporal de pruebas. Ninguno de estos archivos se versiona. No agregue credenciales reales al repositorio.

Los stubs de IdP, Carné, Colecturía y Mensajería son solo para laboratorio. La autenticación local `AUTH_MODE=stub` no es válida para producción. Antes de exponer el servicio, configure OIDC real y los contratos/credenciales aprobados de cada contraparte. Los reintentos HTTP se limitan a GET y a errores de red/timeout/5xx; 4xx nunca se reintenta. Los POST permanecen sin reintento hasta que la contraparte confirme soporte de idempotencia (`HTTP_RETRY_POST_WITH_IDEMPOTENCY=true`).

## Documentación

- `docs/ARQUITECTURA_CONSTRUIDA.md`: componentes, procesos y árbol del repositorio.
- `docs/DEPENDENCIAS_OTROS_GRUPOS.md`: información que deben facilitar Grupos 1/3, 2, 5 y 7.
- `docs/AJUSTES_Y_DECISIONES.md`: ajustes técnicos respecto de los planos, sin alterar los IDs originales.
- `docs/MATRIZ_COBERTURA_ETAPA3.md`: cobertura de CU, RF, suites y pruebas PNF.
- `docs/INFORME_ETAPA3_BORRADOR.md`: fuente Markdown del informe preliminar.
- `docs/INFORME_ETAPA3_BORRADOR.docx` y `.pdf`: versión preliminar marcada BORRADOR - NO ENTREGAR; requiere resultados reales y evidencias antes de entregar.
- `docs/openapi-etapa3.yaml`: contrato de las rutas implementadas en este paquete.
- `docs/EVIDENCIA_CODIGO_MAPA.md`: mapa de archivos para completar el informe con evidencias y líneas de código.
- `docs/INTEGRACION_GRUPO2_CARNET.md`: integración propuesta de vigencia del carné y política de reintentos.

## Advertencia de estado

Este ZIP contiene código y configuración preparados, pero **no acredita una ejecución satisfactoria**: en el entorno donde se generó no están disponibles Docker ni MariaDB. La sintaxis JavaScript/JSON fue comprobada; la compilación de contenedores, DDL, suites y PNF deberán ejecutarse en el equipo del grupo. Revisar `docs/VALIDACION_LOCAL.md`.

## Persistencia y migración

No se incluye `package-lock.json` porque el entorno de preparación no disponía de caché npm offline; `package.json` fija versiones exactas de dependencias. Al primer `docker compose build`, Docker descargará e instalará las dependencias.

La configuración inicial usa `DB_NAME=biblioteca_ues` (el DDL conserva el nombre fijado en la Etapa 2). En una instalación nueva, Compose inicializa el volumen con `database/schema.sql` y crea las cuentas separadas. Si ya existe un volumen MariaDB con la estructura de Etapa 2, no borre datos para forzar el DDL: haga respaldo y revise/aplique una sola vez `database/migrations/001_stage3_core_extensions.sql` con el administrador de BD.

`./infrastructure/scripts/backup-db.sh` genera un respaldo local con permisos 0600; la carpeta `backups/` no se incluye en Git ni en el ZIP.


### Usuario sintético adicional

La semilla incorpora el usuario local de laboratorio `VR24001` (`vr24001@ues.edu.sv`) con tipo y rol `ESTUDIANTE`. Tiene `identity_subject=sub-test-vr24001` para permitir generar un token de desarrollo cuando `AUTH_MODE=stub`. No se crea una cuenta ni contraseña en el IdP institucional. Su `card_code` queda en `NULL` porque no se proporcionó un código de carné de prueba; las operaciones que requieren validar carné deben esperar a que se asocie un carné válido. La semilla restaura este usuario junto con los demás fixtures y no modifica el volumen de base de datos por sí misma.


## Usuario local de prueba VR24001

La semilla incorpora el usuario de laboratorio `VR24001` (`vr24001@ues.edu.sv`) con tipo y rol `ESTUDIANTE`, sujeto sintético `sub-test-vr24001` y código de carné sintético `CAR-VR24001`. La interfaz de laboratorio permite seleccionarlo para iniciar sesión. El código `CAR-VR24001` solo funciona con `CARD_API_MODE=stub`; no es un carné institucional real y no debe enviarse al API HTTP del Grupo 2. Para probar notificaciones reales, la configuración de Mensajería debe quedar validada por contrato con Grupo 7. No se crea usuario ni contraseña en el IdP institucional.
