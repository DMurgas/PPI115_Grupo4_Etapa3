# Integraciones y dependencias entre los ocho grupos

**Actualizado:** 2026-12-10. Estados contrastados con la ficha PPI115 y la coordinación reportada por Grupo 4.

La asignación de sistemas es: Grupos 1/3, Identidad y Catálogos; Grupo 2, Registro de Personas/Carné; Grupo 4, Biblioteca; Grupo 5, Colecturía; Grupo 6, Proceso de Grado; Grupo 7, Mensajería; Grupo 8, Asignación de Carga Académica. La ficha indica que 6 y 8 dependen entre sí, no de Biblioteca.

| Grupo | Servicio asignado | Dirección de integración respecto de Biblioteca | Estado / acción |
|---|---|---|---|
| 1 y 3 | Proveedor de Identidad, Catálogos comunes e infraestructura/proxy del campus | Biblioteca consume autenticación y perfil institucional (INT-01/INT-05); los catálogos compartidos podrían aplicar según contrato | La coordinadora ya inició sesión sintética de laboratorio y vio el catálogo con cinco materiales; la captura no muestra qué host usó. El healthcheck previo de `biblioteca.campus.dpdns.org:8443/api/v1/health` devolvió HTML de la PWA, por lo que conviene repetirlo desde el mismo origen antes de afirmar que el proxy ya enruta la API. En la URL directa `biblioteca.campus.ues:8081`, el healthcheck JSON respondió, pero Chrome alerta por el certificado autofirmado. Siguen faltando contrato y prueba API/OIDC: discovery/issuer, JWKS, client, callback, scopes/claims, roles, cuentas, CA y evidencia de hash robusto de contraseñas. Aclarar consumo de catálogos. |
| 2 | Registro de Personas y Carné | Biblioteca consume vigencia; Grupo 2 consume multas ofrecidas por Biblioteca | E2E de la API de multas reportada como completada por Grupo 2 para `EST-001`, `EST-002` y 404 fail-closed. Servicio de vigencia, token de prueba y CA recibidos/documentados; queda comprobar el adaptador de Biblioteca con carné de estudiante/docente. `EM26001` es titular EMPLEADO y solo verifica el contrato, no elegibilidad del préstamo. Acordar identificador formal para la integración adicional sin reutilizar INT-05. |
| 4 | Biblioteca | Produce API de multas para Grupo 2; sirve a estudiantes/docentes | Despliegue HTTPS de Biblioteca en la VPN reportado como operativo. La interfaz de coordinación usa `10.77.4.10`; el acceso probado a sitio externo del Grupo 1 fue exitoso después de configurar la ruta persistente y DNS del adaptador VPN. Tras el ajuste CORS, los tres nodos, MariaDB y Redis aparecieron saludables; la coordinadora confirmó después el login sintético de laboratorio y la vista del catálogo, sin evidencia visible del host ni prueba OIDC. |
| 5 | Recaudación de Ingresos / Colecturía | Biblioteca consume solvencia (INT-02) y registra multa tardía (INT-03) | Pendiente. Solicitar base URL/puerto VPN, métodos/rutas, request/response, autenticación M2M, CA, semántica de solvencia/errores, idempotencia y resultados de prueba. Ambos adaptadores permanecen en stub; esta conexión sí bloquea reservas/préstamos de estudiantes y la multa oficial de devolución tardía. |
| 6 | Proceso de Grado | Ninguna llamada directa de Biblioteca descrita | No pedir API a Grupo 6. Según la ficha, consulta Registro de Personas, Colecturía y carga docente de Grupo 8. Reconfirmar solo si docente cambia el alcance. |
| 7 | Mensajería Interna | Biblioteca consume envío de notificaciones (INT-04) | Contrato HTTP y CA están documentados; TCP/TLS al servidor fue comprobado en una revisión previa. Falta token por canal privado, modo HTTP desde Biblioteca, notificación real de reserva y job de vencimiento, más comprobación del buzón. Mantener stub hasta esas pruebas. |
| 8 | Asignación de Carga Académica | Ninguna llamada directa de Biblioteca descrita | No pedir API a Grupo 8. La ficha establece intercambio con Grupo 6 para validar carga docente/procesos de grado; no identifica a Biblioteca como consumidor. |

## Integraciones del contrato de Grupo 4

| ID de Grupo 4 | Contraparte | Función | Estado |
|---|---|---|---|
| INT-01 | Grupos 1/3 — IdP | Autenticación institucional OIDC | Pendiente de issuer/discovery, registro de cliente, scopes, callback y prueba Authorization Code + PKCE. |
| INT-02 | Grupo 5 — Colecturía | Consultar solvencia de estudiantes | Pendiente de contrato y E2E; no presumir solvente ante falla. |
| INT-03 | Grupo 5 — Colecturía | Registrar multa por devolución tardía | Pendiente de contrato, idempotencia y E2E; Biblioteca no calcula el monto. |
| INT-04 | Grupo 7 — Mensajería | Solicitar notificaciones por reserva y vencimiento | Contrato recibido; falta enviar desde Biblioteca y verificar recepción. |
| INT-05 | Grupos 1/3 — IdP | Consultar perfil, estado, roles y atributos | Pendiente de endpoint/claims y acuerdo de mapeo de roles. La API de carné del Grupo 2 no lo sustituye. |
| INT-08 | Biblioteca ofrece a Grupo 2 | Consulta de multas bibliotecarias | E2E reportada por Grupo 2 como completada con solvente, multa e inexistente 404; falta formalizar el mecanismo de token de servicio y conservar evidencia/cierre del contrato. |
| INT-09 | Editoriales/proveedores | Intercambio de catálogos y facturas | Diferida por alcance de núcleo de Etapa 3; la ficha original la incluye como visión del sistema, por lo que dejarla listada como diferida, no como inexistente. |
| Adicional, ID por acordar | Grupo 2 — Registro/Carné | Consultar vigencia del carné | Contrato y credencial/CA recibidos; falta E2E del adaptador con un estudiante/docente y aprobación del ID de integración. No renombrar INT-05. |

## Datos comunes y alcance no definido

La ficha general dice que Identidad/Catálogos publica información organizativa común (facultades, escuelas, unidades). La Etapa 1 del Grupo 4 identifica INT-01/INT-05 para IdP, pero no asigna un ID ni una ruta concreta para consultar esos catálogos. Confirmar si el núcleo de Biblioteca debe consumirlos y registrar el contrato aprobado antes de implementar un adaptador nuevo. No se trata como bloqueo funcional de CU-01 a CU-05 sin esa confirmación.

## Requisitos para cada coordinación externa

- Pedir el contrato por escrito, entorno de pruebas, casos positivos/negativos y persona responsable de confirmar el resultado.
- Intercambiar tokens, secretos y certificados privados solo por canal privado. Nunca copiar `.env`, claves `.key` o `svc_*` a Git, informes o capturas.
- Mantener CA verificada en cada conexión TLS. No desactivar validación de certificado.
- Registrar en `docs/CONTRATOS_EXTERNOS_POR_CONFIRMAR.md` toda modificación de ID, contrato o alcance.
