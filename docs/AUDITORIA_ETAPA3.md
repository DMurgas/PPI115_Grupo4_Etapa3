# Auditoría general de Etapa 3

**Fecha:** 2026-12-10
**Proyecto:** Sistema de Biblioteca Universitaria — Grupo 4
**Base:** rúbricas de Etapas 1 y 3, ficha PPI115 de los ocho grupos, documentación y código del repositorio, y estado de coordinación reportado por la coordinadora.

## Dictamen

El núcleo del sistema está implementado en el repositorio y la coordinadora confirmó que Biblioteca está publicada en la VPN y funciona. También abrió correctamente desde la VPN el catálogo del Grupo 1 en `https://10.77.1.10:8091/grupo01/catalogos`, después de agregar una ruta persistente a `10.77.0.0/16` por `10.77.4.1` y configurar el DNS VPN `10.77.0.2`.

Eso confirma conectividad web entre esos dos equipos, pero no demuestra el contrato API/OIDC ni completa las pruebas ST/PNF. La entrega continúa **parcial** hasta ejecutar y guardar evidencia de las pruebas, completar las integraciones directas de IdP/Catálogos y Colecturía, hacer una prueba real de Mensajería desde Biblioteca y cerrar los puntos de trazabilidad y el informe.

## Mapa de los ocho grupos

| Grupo | Sistema / responsabilidad según la ficha | ¿Biblioteca necesita integración directa? | Situación para Grupo 4 |
|---|---|---|---|
| 1 y 3 | Proveedor institucional de Identidad y Catálogos; servicio común del campus | **Sí.** INT-01 autenticación/OIDC e INT-05 perfil/atributos; confirmar el alcance de los catálogos organizativos comunes | El catálogo web del Grupo 1 responde desde la VPN. Faltan discovery/issuer, cliente, callback, claims/roles, perfiles de prueba y cierre OIDC. La página accesible no demuestra esos flujos. Confirmar si Biblioteca debe consumir directamente facultades/escuelas/unidades y bajo qué contrato. |
| 2 | Registro de Personas y emisión/renovación de carné; además consume la consulta de multas de Biblioteca | **Sí.** Biblioteca consulta vigencia de carné; Grupo 2 consulta multas de Biblioteca | El Grupo 2 reportó la E2E de la API de multas (`EST-001`, `EST-002`, 404 fail-closed) como completada. El contrato, token de prueba y CA de vigencia están documentados; falta ejecutar desde el adaptador de Biblioteca con un carné de estudiante/docente elegible. `EM26001` es empleado y solo sirve para comprobar el contrato del endpoint. Aprobar el ID formal de esta integración adicional: no es INT-05. |
| 4 | Biblioteca (este proyecto) | — | Publicación VPN reportada como operativa; la comprobación disponible de otro grupo fue el sitio del Grupo 1. La revisión no pudo consultar Docker para comprobar el estado actual de todos los contenedores. |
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
- El Backend rechazaba el origen HTTPS de la propia UI porque el allowlist CORS solo incluía las URL de localhost. Se agregaron los orígenes conocidos de Biblioteca y se recrearon los tres nodos; `docker compose ps` los mostró saludables. Falta confirmar el acceso en navegador después del cambio.
- La auditoría no leyó `.env` ni inspeccionó secretos. `.env`, `.env.runtime`, `.env.testing` y `certs/` aparecen excluidos por `.gitignore`; verificar que ningún secreto/certificado privado haya entrado al historial antes de entregar.

### Pruebas y evidencias obligatorias

- La matriz declara 74 pruebas ST. No se encontró evidencia de ejecución PASS/FAIL; los archivos de prueba no equivalen a resultados.
- PNF-01 concurrencia, PNF-06 revocación distribuida y PNF-02 tolerancia a fallos están preparados como scripts, pero faltan ejecución, métricas y evidencia.
- Falta inicializar el DDL en una base aislada MariaDB 10.11 desde cero y comprobar las restricciones.
- Faltan evidencias de PWA, logout/limpieza, `docker compose ps`, resultados completos de suites y defectos reales encontrados/corregidos. No inventar resultados para llenar el informe.
- La rúbrica permite el modo de una máquina como excepción de laboratorio, pero exige arquitectura distribuida y los escenarios PNF entre nodos.

## Pendientes externos ordenados por prioridad

1. **Grupos 1/3:** recibir contrato y configuración real del IdP, registrar cliente Biblioteca, acordar mapeo de claims y roles, probar autorización/login/logout, aportar evidencia del hash robusto de contraseñas del IdP y aclarar el contrato de catálogos comunes. Mantener stub hasta terminar las pruebas.
2. **Grupo 5:** iniciar coordinación para INT-02 solvencia e INT-03 registro de multa. No cambiar a REAL ni asegurar solvencia o multa registrada sin respuestas verificadas.
3. **Grupo 7:** solicitar token por canal privado, activar solo Mensajería HTTP y comprobar reserva, aviso de vencimiento y recepción. No activar ni compartir secretos en Git.
4. **Grupo 2:** conservar evidencia de su E2E de multas; probar la consulta de vigencia desde Biblioteca con un carné de estudiante/docente y decidir con docente/contraparte el identificador de integración de esa API.
5. **Grupos 6 y 8:** ninguna petición de integración a Biblioteca por ahora; solicitar aclaración solo si el docente agrega esa relación al alcance.

## Mejoras internas realizadas en esta auditoría

- Se actualizó este dictamen para reflejar la conectividad VPN y la apertura comprobada del catálogo del Grupo 1 sin confundirlas con OIDC, API o pruebas de la aplicación.
- Se rehízo el mapa de dependencias para cubrir los ocho grupos y separar conexiones directas de coordinaciones ajenas al núcleo.
- Se corrigió la explicación duplicada del usuario sintético `VR24001` en el README, se sincronizaron las dos semillas (`backend/seeds` y `database/seeds`) y se aclaró que `CAR-VR24001` solo funciona con `CARD_API_MODE=stub`.
- Se registró que el entorno de esta auditoría no pudo consultar Docker por denegación de acceso a `dockerDesktopLinuxEngine`; por tanto no se ejecutaron pruebas ni se afirma estado actual de contenedores.
- En seguimiento se consultó Docker con permiso ampliado, se aplicó el ajuste de CORS y se confirmó que los tres nodos, BD, Redis y Nginx están activos; no se ejecutaron suites ni llamadas funcionales.

## Alcance y límites de verificación

Se hizo revisión estática de documentación/código y lectura de las rúbricas. No se ejecutaron suites, jobs ni llamadas de integración. El mensaje de éxito VPN y la apertura web del Grupo 1 son comprobaciones manuales reportadas por la coordinadora; todavía hay que guardar capturas/salidas apropiadas en `evidence/runtime/` para incorporarlas como evidencia de entrega.
