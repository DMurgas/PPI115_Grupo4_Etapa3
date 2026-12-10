# Auditoría general de Etapa 3

**Fecha de revisión:** 2026-12-09  
**Proyecto:** Biblioteca Universitaria — Grupo 4  
**Base:** rúbrica de Etapa 3, ficha oficial de proyectos, documentación local y estado observable del checkout.

## Dictamen

El núcleo funcional y la arquitectura de laboratorio están implementados en código, y la colaboración con Grupo 2 produjo una integración real verificable de multas. La entrega todavía no está lista para declararse completa: no hay evidencia de ejecución de las 74 pruebas ni de los tres protocolos PNF; OIDC/INT-01 e INT-05 siguen esperando a Grupos 1/3; Colecturía de Grupo 5 no ha publicado contrato; Mensajería de Grupo 7 tiene contrato, pero falta envío/recepción real; y el informe final/evidencias están pendientes.

## Implementado y conocido

- Núcleo documentado para CU-01 catálogo, CU-02 reserva, CU-03 préstamo, CU-04 devolución y CU-05 sesión.
- Arquitectura Compose de laboratorio con Nginx, tres procesos de aplicación, MariaDB y Redis compartidos. Ejecuta en una máquina: no demuestra por sí sola separación física de servidores.
- Suites ST-01/02/04/07/10 y datasets mapeados; el código declara 74 pruebas.
- Guiones para PNF-01 concurrencia, PNF-06 revocación compartida y PNF-02 continuidad al detener un nodo. No se encontraron resultados medidos/evidencia final.
- INT-02 desde el punto de vista de Grupo 2 (su sistema consulta multas de Biblioteca) fue probado por Grupo 2: `EST-001` solvente, `EST-002` con multa, y el desconocido recibe 404 y falla cerrado.
- API de vigencia de carné de Grupo 2 y publicación TLS de Biblioteca tienen configuración/documentación; hay que validar el flujo desde la app Biblioteca con un carné válido de estudiante/docente antes de afirmar que cubre un préstamo completo. `EM26001` es empleado y no pasa las reglas de elegibilidad locales.
- Grupo 7 confirmó contrato HTTP de notificaciones; todavía falta probar entrega de notificación iniciada por Biblioteca y aviso de vencimiento.

## Brechas que bloquean el cierre

1. **Pruebas:** arrancar Docker, validar DDL MariaDB 10.11 en el esquema aislado, correr todas las suites y archivar resultados reproducibles.
2. **PNF:** ejecutar los tres escenarios, registrar tiempos/códigos/nodos y guardar los JSON de evidencia. Los scripts sin métricas no satisfacen la rúbrica.
3. **Grupo 1/3 (IdP):** obtener discovery/issuer, endpoints, client registration, scopes/claims, callback, CA y cuentas de prueba; terminar login, perfil y cierre de sesión real. Mantener stub para pruebas locales hasta tenerlo.
4. **Grupo 5 (Colecturía):** acordar INT-02 solvencia y INT-03 registro de multa con payloads, autenticación, idempotencia, estados/errores, datos de prueba y ventana E2E. Es una dependencia directa del núcleo de Biblioteca.
5. **Grupo 7:** guardar API key en `.env`, activar `MESSAGING_MODE=http`, enviar reserva/aviso de vencimiento y confirmar recepción/deduplicación sin exponer credenciales.
6. **Informe:** actualizar URL real del repo, cobertura, resultados medidos, 3–5 defectos efectivamente encontrados y corregidos o con limitación/causa; exportar versiones DOCX y PDF consistentes. No inventar fallos.
7. **Despliegue:** documentar la excepción de laboratorio de una sola máquina; reunir evidencia si el docente requiere RESTR-01 con servidores separados. Mantener `.env`, certificados privados y evidencias sensibles fuera de Git.

## Grupos 5 y 6: conexiones

- **Grupo 5 — Recaudación/Colecturía:** sí, escribirles ahora. Su ficha cubre pagos de multas de Biblioteca y cartera/solvencia; Biblioteca necesita consultar solvencia antes de reservar/prestar y registrar la multa oficial por retraso al devolver. Solicitar contrato y ventana de pruebas para ambas rutas (INT-02/INT-03 en la matriz de Grupo 4). Hasta el acuse de Colecturía, Biblioteca no debe afirmar que la multa fue registrada ni calcular el monto oficial.
- **Grupo 6 — Proceso de Grado:** no aparece una conexión directa con Biblioteca en la ficha. Grupo 6 debe consultar calidad/estado al sistema de Registro de Personas y solvencia a Colecturía. No es bloqueo del núcleo ni hace falta pedirles credenciales/API por ahora. Enviar solo una confirmación breve preguntando si su contrato aprobado agregó una consulta a Biblioteca; si responden que sí, solicitar ruta y contrato exacto antes de implementarla.
- **Grupos 1/3:** la integración de identidad sigue siendo un bloqueo conocido y requiere seguimiento explícito; no puede cerrarse con los stubs.

## Cambios de esta auditoría

- Se aisló el runner y la topología PNF (tres nodos y Nginx) con bases y Redis independientes para test, y se agregó un bloqueo preventivo al reset contra esquemas sin sufijo `_test`.
- Se actualizó `.env.example`, inicialización local y README para reflejar el aislamiento.
- Se actualizó la matriz de dependencias con los estados actuales de Grupos 1/3, 2, 5, 6 y 7; se corrigieron IP y estado de Grupo 4.
- Se sustituyó la validación heredada de “Docker no disponible en preparación” por el resultado observado en esta revisión y los pasos reproducibles pendientes.

## Límite de esta auditoría

En esta sesión el daemon Docker no estaba disponible, por eso no se pudo ejecutar la suite, inicializar MariaDB ni generar evidencia PNF. El checkout local está detrás de `origin/main` por cuatro commits; no se integraron porque `.git` está en modo solo lectura. Comparar y sincronizar esos documentos antes de preparar el commit de la auditoría.
