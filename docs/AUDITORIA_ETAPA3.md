# Auditoría general de Etapa 3

**Fecha:** 2026-12-11
**Proyecto:** Sistema de Biblioteca Universitaria — Grupo 4
**Base:** rúbricas de Etapas 1 y 3, ficha PPI115 de los ocho grupos, documentación y código del repositorio, y estado de coordinación reportado por la coordinadora.

## Dictamen

### Actualización de autenticación — 2026-12-11

Grupo 1/3 entregó la configuración OIDC y la coordinadora confirmó que las cuentas con sus roles ya existen en el IdP. Biblioteca se configura en modo `oidc`: no crea usuarios ni ofrece login sintético en el despliegue operativo. El catálogo queda accesible tras validar identidad y rol; las operaciones que requieren el perfil bibliográfico local permanecen bloqueadas hasta relacionar cada identidad autorizada con su registro local existente. Metadata/JWKS se comprobaron desde un nodo; falta una prueba real de navegador, rol y logout y guardar evidencia. La integración está implementada y habilitada, pero el CU-05 no se declara cerrado hasta ese E2E.

El núcleo del sistema está implementado en el repositorio y la coordinadora confirmó que Biblioteca está publicada en la VPN y funciona. También abrió correctamente desde la VPN el catálogo del Grupo 1 en `https://10.77.1.10:8091/grupo01/catalogos`, después de agregar una ruta persistente a `10.77.0.0/16` por `10.77.4.1` y configurar el DNS VPN `10.77.0.2`.

Eso confirma conectividad web entre esos dos equipos, pero no demuestra el contrato API/OIDC ni completa las pruebas ST/PNF. La entrega continúa **parcial** hasta ejecutar y guardar evidencia de las pruebas, completar las integraciones directas de IdP/Catálogos y Colecturía, hacer una prueba real de Mensajería desde Biblioteca y cerrar los puntos de trazabilidad y el informe.

## Mapa de los ocho grupos

| Grupo | Sistema / responsabilidad según la ficha | ¿Biblioteca necesita integración directa? | Situación para Grupo 4 |
|---|---|---|---|
| 1 y 3 | Proveedor institucional de Identidad y Catálogos; infraestructura/proxy del campus | **Sí.** INT-01 autenticación/OIDC e INT-05 perfil/atributos; confirmar el alcance de catálogos y completar la vinculación local | Grupo 1 entregó discovery/JWKS, endpoints, cliente `grupo-04-app`, callback exacto para `10.77.4.10:8081` y CA temporal. Se aplicó la migración local y se desplegó el flujo OIDC en nodos saludables; falta vincular una cuenta autorizada por `(issuer, sub)`, acordar permisos locales, activar `AUTH_MODE=oidc` y probar login real. La captura anterior de login sintético no demuestra OIDC. Confirmar alcance de catálogos comunes. |
| 2 | Registro de Personas y emisión/renovación de carné; además consume la consulta de multas de Biblioteca | **Sí.** Biblioteca consulta vigencia de carné; Grupo 2 consulta multas de Biblioteca | El Grupo 2 reportó la E2E de la API de multas (`EST-001`, `EST-002`, 404 fail-closed) como completada. El contrato, token de prueba y CA de vigencia están documentados; falta ejecutar desde el adaptador de Biblioteca con un carné de estudiante/docente elegible. `EM26001` es empleado y solo sirve para comprobar el contrato del endpoint. Aprobar el ID formal de esta integración adicional: no es INT-05. |
| 4 | Biblioteca (este proyecto) | — | Publicación VPN reportada como operativa; después del ajuste CORS, los tres nodos, MariaDB y Redis se observaron saludables. Una captura posterior confirma login sintético de laboratorio y catálogo con cinco materiales; no prueba OIDC institucional ni suites ST/PNF. |
| 5 | Recaudación de Ingresos / Colecturía | **Sí, dependencia crítica.** INT-02 consulta solvencia e INT-03 registra multa tardía | No se ha recibido contrato real confirmado ni se ha realizado E2E. Los adaptadores permanecen en stub. Solicitar URL/puerto, rutas, JSON, auth M2M, CA, errores, idempotencia, casos solvente/insolvente y datos/ventana de prueba. |
| 6 | Proceso de Grado | **No** según el enunciado publicado | Consulta Registro, Colecturía y carga académica del Grupo 8. No se exige una API de Biblioteca; basta confirmar si el docente cambió el contrato. |
| 7 | Mensajería Interna | **Sí.** INT-04 notificaciones por reserva y vencimiento | Contrato y CA del servicio están documentados; hay evidencia anterior de TCP/TLS al servicio, pero no de envío iniciado por Biblioteca ni recepción en el buzón. Falta token privado, aplicar `MESSAGING_MODE=http`, probar notificación de reserva y job de vencimiento, y comprobar el buzón. |
| 8 | Asignación de Carga Académica | **No** según el enunciado publicado | Se coordina con Proceso de Grado (Grupo 6) para contar procesos asignados; no se documenta consumo de Biblioteca. No pedir API para el núcleo actual. |

La ficha también describe editoriales como intercambio bibliográfico. INT-09 queda diferida por el alcance acotado de Etapa 3; no bloquea el núcleo si la rúbrica aprobada no la incluye.

## Requisitos de Etapa 3 frente al proyecto

### Implementación

- El repositorio implementa CU-01 catálogo, CU-02 reserva, CU-03 préstamo, CU-04 devolución y CU-05 sesión. La rúbrica pide los tres o cuatro CU principales, login/logout y las interfaces necesarias para operarlos.
- La arquitectura Compose incluye Balanceador, tres Nodos de Aplicación, BD MariaDB central y Redis compartido. Es un laboratorio de una máquina con contenedores; documentar esta excepción y obtener aprobación/despliegue separado si se exige la restricción RESTR-01 en infraestructura física.
- La ruta HTTPS del Grupo 1 cargó en navegador según la coordinadora. Esto no demuestra que el certificado sea de confianza para otros clientes ni que el nombre DNS oficial esté publicado.
- El Backend rechazaba el origen HTTPS de la propia UI porque el allowlist CORS solo incluía las URL de localhost. Se amplió la lista y el preflight directo al nodo permite el origen oficial; luego la coordinadora confirmó con captura que pudo iniciar sesión en modo de laboratorio y abrir el catálogo. La URL de esa captura no está visible. Un healthcheck previo por el host proxy devolvió HTML de la PWA en vez del JSON de API; hay que repetirlo contra el mismo host que usa la UI para determinar si sigue pendiente el enrutamiento `/api/`. El listener directo devuelve JSON, aunque Chrome advierte que el certificado autofirmado no es de confianza.
- La auditoría no leyó `.env` ni inspeccionó secretos. `.env`, `.env.runtime`, `.env.testing` y `certs/` aparecen excluidos por `.gitignore`; verificar que ningún secreto/certificado privado haya entrado al historial antes de entregar.

### Pruebas y evidencias obligatorias

- La matriz declara 74 pruebas ST. No se encontró evidencia de ejecución PASS/FAIL; los archivos de prueba no equivalen a resultados.
- PNF-01 concurrencia, PNF-06 revocación distribuida y PNF-02 tolerancia a fallos están preparados como scripts, pero faltan ejecución, métricas y evidencia.
- Falta inicializar el DDL en una base aislada MariaDB 10.11 desde cero y comprobar las restricciones.
- Faltan evidencias de PWA, logout/limpieza, `docker compose ps`, resultados completos de suites y defectos reales encontrados/corregidos. No inventar resultados para llenar el informe.
- La rúbrica permite el modo de una máquina como excepción de laboratorio, pero exige arquitectura distribuida y los escenarios PNF entre nodos.

## Pendientes externos ordenados por prioridad

1. **Grupos 1/3 e infraestructura:** vincular una cuenta local autorizada, acordar permisos locales, confiar el certificado de Biblioteca en el navegador, activar OIDC y completar login/logout entre nodos. Renovar la CA antes de su vencimiento y aclarar el alcance de catálogos comunes. Mantener stub hasta terminar la prueba.
2. **Grupo 5:** iniciar coordinación para INT-02 solvencia e INT-03 registro de multa. No cambiar a REAL ni asegurar solvencia o multa registrada sin respuestas verificadas.
3. **Grupo 7:** solicitar token por canal privado, activar solo Mensajería HTTP y comprobar reserva, aviso de vencimiento y recepción. No activar ni compartir secretos en Git.
4. **Grupo 2:** conservar evidencia de su E2E de multas; probar la consulta de vigencia desde Biblioteca con un carné de estudiante/docente y decidir con docente/contraparte el identificador de integración de esa API.
5. **Grupos 6 y 8:** ninguna petición de integración a Biblioteca por ahora; solicitar aclaración solo si el docente agrega esa relación al alcance.

## Mejoras internas realizadas en esta auditoría

- Se actualizó este dictamen para reflejar la conectividad VPN y la apertura comprobada del catálogo del Grupo 1 sin confundirlas con OIDC, API o pruebas de la aplicación.
- Se rehízo el mapa de dependencias para cubrir los ocho grupos y separar conexiones directas de coordinaciones ajenas al núcleo.
- Se corrigió la explicación duplicada del usuario sintético `VR24001` en el README, se sincronizaron las dos semillas (`backend/seeds` y `database/seeds`) y se aclaró que `CAR-VR24001` solo funciona con `CARD_API_MODE=stub`.
- La consulta inicial de Docker recibió denegación de acceso a `dockerDesktopLinuxEngine`. En seguimiento se consultó Docker con permiso ampliado, se aplicó el ajuste de CORS y se confirmó que los tres nodos, BD, Redis y Nginx estaban activos. Después, la coordinadora aportó captura del acceso al laboratorio y catálogo; no se ejecutaron suites ST/PNF.

## Alcance y límites de verificación

Se hizo revisión estática de documentación/código y lectura de las rúbricas. No se ejecutaron suites, jobs ni llamadas de integración. El acceso al catálogo de Grupo 1 y el login sintético de Biblioteca son comprobaciones manuales reportadas mediante conversación/captura; todavía hay que guardar capturas/salidas apropiadas en `evidence/runtime/` para incorporarlas como evidencia de entrega. La captura de login no permite identificar el origen y no demuestra OIDC.
