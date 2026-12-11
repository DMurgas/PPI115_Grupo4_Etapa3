# Sistema de Biblioteca Universitaria — PPI115 Grupo 4

Paquete de implementación inicial de Etapa 3 basado en los identificadores y diseños aprobados en Etapas 1 y 2.

## Levantar el laboratorio

1. Requisitos: Docker Engine/Desktop con Docker Compose v2 y Node.js 20+ en el equipo desde el que se ejecutan los protocolos PNF.
2. Generar secretos locales: `./infrastructure/scripts/init-local.sh`.
3. Levantar el sistema y cargar la semilla: `./infrastructure/scripts/up-local.sh`.
4. Abrir `http://localhost:8080`. Por defecto Nginx queda enlazado solo a loopback; para habilitar una prueba controlada por VPN, revisar `docs/DESPLIEGUE_VPN_PRUEBA.md`.

## Pruebas

- Ejecutar todas las suites principales: `docker compose --profile testing run --rm test-runner npm run test:st`.
- Ejecutar una suite por separado: `docker compose --profile testing run --rm test-runner npm run test:st01` (o `test:st02`, `test:st04`, `test:st07`, `test:st10`).
- Antes de PNF, levantar la topología aislada de pruebas: `docker compose --profile testing up -d --build test-nginx` (publica solo en `127.0.0.1:8081` y crea tres nodos de test en `3101–3103`). Luego desde el host, con Docker CLI y Node.js 20+: `cd backend && npm run test:pnf01`, `npm run test:pnf06`, `npm run test:pnf02`.
- Cada caso de las suites ST restaura el conjunto semilla determinista con una cuenta temporal separada.

## Seguridad y configuración

`init-local.sh` crea `.env`, `.env.runtime` y `.env.testing` con permisos 0600. Los nodos normales se levantan con `TESTING_ENABLED=false`; los nodos `test-app*` usan `db-test`/`redis-test`, el esquema `biblioteca_ues_test` y el prefijo Redis `biblioteca_test`. La interfaz `test-nginx` y las rutas PNF operan solo sobre ese stack. `resetSeed()` rechaza cualquier base que no termine en `_test`. En instalaciones nuevas, `biblioteca_seed` solo se crea en la base aislada de pruebas. Si la base persistente fue inicializada con una versión anterior, un administrador debe revisar y quitar esa cuenta del MariaDB runtime si aún existe. Los Nodos de Aplicación normales usan `.env.runtime`, que no contiene la cuenta de pruebas ni la contraseña root. `.env.testing` se usa solo en servicios temporales/perfil de pruebas. Ninguno de estos archivos se versiona. No agregue credenciales reales al repositorio.

Los stubs de IdP, Carné, Colecturía y Mensajería son solo para laboratorio. El despliegue actual de Biblioteca usa exclusivamente OIDC de Campus (`AUTH_MODE=oidc`); el inicio sintético y `/auth/dev-token` no están habilitados. Los usuarios y roles se validan desde el proveedor y no se crean cuentas locales al iniciar sesión. El catálogo queda disponible tras autenticar; las operaciones que necesitan relaciones bibliográficas locales (reservas, préstamos, devoluciones) requieren que el perfil institucional ya tenga su registro correspondiente en Biblioteca. `AUTH_MODE=stub` solo se configura en el stack aislado de pruebas. Los reintentos HTTP se limitan a GET y a errores de red/timeout/5xx; 4xx nunca se reintenta. Los POST permanecen sin reintento hasta que la contraparte confirme soporte de idempotencia (`HTTP_RETRY_POST_WITH_IDEMPOTENCY=true`).

## Documentación

- `docs/ARQUITECTURA_CONSTRUIDA.md`: componentes, procesos y árbol del repositorio.
- `docs/DEPENDENCIAS_OTROS_GRUPOS.md`: información que deben facilitar Grupos 1/3, 2, 5 y 7.
- `docs/AUDITORIA_ETAPA3.md` y `docs/VALIDACION_LOCAL.md`: estado general, brechas y evidencia disponible.
- `docs/AJUSTES_Y_DECISIONES.md`: ajustes técnicos respecto de los planos, sin alterar los IDs originales.
- `docs/MATRIZ_COBERTURA_ETAPA3.md`: cobertura de CU, RF, suites y pruebas PNF.
- `docs/INFORME_ETAPA3_BORRADOR.md`: fuente Markdown del informe preliminar.
- `docs/INFORME_ETAPA3_BORRADOR.docx` y `.pdf`: versión preliminar marcada BORRADOR - NO ENTREGAR; requiere resultados reales y evidencias antes de entregar.
- `docs/openapi-etapa3.yaml`: contrato de las rutas implementadas en este paquete.
- `docs/EVIDENCIA_CODIGO_MAPA.md`: mapa de archivos para completar el informe con evidencias y líneas de código.
- `docs/INTEGRACION_GRUPO2_CARNET.md`: integración propuesta de vigencia del carné y política de reintentos.
- `docs/INTEGRACION_GRUPO7_MENSAJERIA.md` y `docs/INTEGRACION_IDP_CAMPUS.md`: contratos/pendientes de mensajería e identidad.

## Estado de las pruebas

La conectividad de Biblioteca por VPN y la apertura del catálogo del Grupo 1 fueron confirmadas manualmente por la coordinadora. Esto no acredita resultados de suites ST, protocolos PNF ni OIDC real. Revisar `docs/VALIDACION_LOCAL.md` y `docs/AUDITORIA_ETAPA3.md`; no reportar PASS sin evidencia guardada.

## Persistencia y migración

No se incluye `package-lock.json` porque el entorno de preparación no disponía de caché npm offline; `package.json` fija versiones exactas de dependencias. Al primer `docker compose build`, Docker descargará e instalará las dependencias.

La configuración inicial usa `DB_NAME=biblioteca_ues` (el DDL conserva el nombre fijado en la Etapa 2). En una instalación nueva, Compose inicializa el volumen con `database/schema.sql` y crea las cuentas separadas. Si ya existe un volumen MariaDB con la estructura de Etapa 2, no borre datos para forzar el DDL: haga respaldo y revise/aplique una sola vez `database/migrations/001_stage3_core_extensions.sql` con el administrador de BD.

`./infrastructure/scripts/backup-db.sh` genera un respaldo local con permisos 0600; la carpeta `backups/` no se incluye en Git ni en el ZIP.


## Usuario local de prueba VR24001

La semilla incorpora el usuario de laboratorio `VR24001` (`vr24001@ues.edu.sv`) como `ESTUDIANTE`, con sujeto sintético `sub-test-vr24001` y carné sintético `CAR-VR24001`. La interfaz de laboratorio permite seleccionarlo cuando `AUTH_MODE=stub`. No se crea usuario ni contraseña en el IdP institucional. `CAR-VR24001` solo es válido con `CARD_API_MODE=stub`; no enviarlo al API real del Grupo 2. Para probar una integración real de carné, se debe asociar un código institucional vigente de un estudiante o docente.

El Grupo 7 acepta el identificador `VR24001` o el correo `vr24001@ues.edu.sv` para el buzón de prueba. La aceptación del envío debe verificarse desde Biblioteca y luego comprobarse en el buzón; la existencia del usuario semilla por sí sola no demuestra entrega.
