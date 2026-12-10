# Informe técnico — Etapa 3: Implementación del núcleo y pruebas

**BORRADOR — NO ENTREGAR COMO VERSIÓN FINAL**

## Carátula

**Universidad:** Universidad de El Salvador  
**Facultad:** Facultad de Ingeniería y Arquitectura  
**Escuela:** Ingeniería de Sistemas Informáticos  
**Asignatura:** PPI115 — Programación para Internet  
**Docente:** Ing. Carlos Balmore Ortiz  
**Proyecto:** Sistema de Biblioteca Universitaria  
**Grupo:** 4  
**Integrantes:**

- García Mejía, Rubí Angélica — GM25054
- Martínez Ramírez, Ricardo Ernesto — MR25051
- Murgas Hernandez, David Fernando — MH25061
- Salazar Ponce, Odalis Dayanara — SP25008

**Repositorio:** https://github.com/DMurgas/PPI115_Grupo4_Etapa3
**Versión:** Borrador técnico, actualizado con auditoría del 2026-12-09; todavía no entregable.

## 1. Carátula, cobertura y ajustes

La cobertura propuesta para Etapa 3 comprende CU-01, CU-02, CU-03 y CU-04, junto con CU-05 para iniciar sesión y el cierre de sesión con revocación distribuida. La matriz de relación CU/RF/CA/INT/ST está en `MATRIZ_COBERTURA_ETAPA3.md`.

Los requisitos fuera del núcleo se declararán diferidos según la guía Etapa 3. Deben revisarse contra los identificadores exactos de la matriz final aprobada de Etapa 2 antes de publicar la versión final.

Los ajustes técnicos propuestos están registrados en `AJUSTES_Y_DECISIONES.md`. No se cambian silenciosamente los IDs originales. La integración de vigencia del carné del Grupo 2 es adicional propuesta y no reemplaza la INT-05 de perfil institucional del IdP.

## 2. Arquitectura construida y evidencia en código

La arquitectura de laboratorio contiene Nginx como Balanceador, tres instancias Express (Nodos de Aplicación), MariaDB centralizada y Redis como Almacén de Sesiones. La PWA se entrega desde Nginx. El árbol de directorios y las capas del C4 Nivel 3 se describen en `ARQUITECTURA_CONSTRUIDA.md`.

**Evidencias que faltan para versión final:**

- Captura/salida de `docker compose ps` con los tres nodos, Balanceador, Redis y MariaDB saludables.
- Extractos de código con líneas exactas de JWT/RBAC/revocación, transacción RN crítica, consultas parametrizadas y grants de `biblioteca_app`.
- Evidencia de instalación de la PWA y limpieza de caché/token al cerrar sesión.
- Configuración real del IdP y conectividad con otros grupos.

La modalidad de Compose en una sola máquina es solo laboratorio. RESTR-01 exige tres servidores independientes para despliegue institucional, sujeto a coordinación con los Grupos 1/3.

## 3. Resultados de pruebas funcionales ST-XX / DS-XX.n

Se prepararon 74 tests en `backend/tests/st-suites.test.js`. Los 65 datasets funcionales de ST-01, ST-02, ST-04, ST-07 y ST-10 se asocian a pruebas en código. DS-01.11 es la falla de nodo y se cubre mediante PNF-02. El Test Runner temporal restaura la semilla sintética antes de cada test.

**Resultados no disponibles todavía.** En la auditoría del 2026-12-09 Docker Desktop no tenía disponible su daemon Linux. No insertar PASS/FAIL hasta ejecutar en entorno con Docker, MariaDB y Redis. El test runner ahora usa `db-test`/`redis-test` y `resetSeed()` bloquea bases que no terminen en `_test`. Las instrucciones están en README y `VALIDACION_LOCAL.md`. Después de ejecutar, completar la tabla:

| Suite | Herramienta | Datasets ejecutados | PASS | FAIL | Evidencia |
|---|---|---:|---:|---:|---|
| ST-01 | Node.js `node:test` + Supertest | Pendiente | — | — | `evidence/runtime/ST-01.txt` |
| ST-02 | Node.js `node:test` + Supertest | Pendiente | — | — | `evidence/runtime/ST-02.txt` |
| ST-04 | Node.js `node:test` + Supertest | Pendiente | — | — | `evidence/runtime/ST-04.txt` |
| ST-07 | Node.js `node:test` + Supertest | Pendiente | — | — | `evidence/runtime/ST-07.txt` |
| ST-10 | Node.js `node:test` + Supertest | Pendiente | — | — | `evidence/runtime/ST-10.txt` |

## 4. Pruebas no funcionales

Los scripts para PNF-01, PNF-06 y PNF-02 están en `tests/pnf/`. Las métricas reales, timestamps, nodos observados y resultados se anexarán después de ejecutarlos; no hay resultados medidos incorporados a este borrador.

## 5. Defectos y limitaciones

Completar después de ejecución con 3–5 defectos reales: ID, suite/CU, causa raíz y solución. No inventar defectos hipotéticos.

Limitaciones conocidas en el momento de este borrador:

- OIDC real y consulta de perfil INT-05 dependen de configuración/contrato de Grupos 1/3.
- La API de vigencia del carné del Grupo 2 requiere credencial M2M y CA mkcert; el identificador formal de esta integración adicional debe ser aprobado. La prueba con empleado `EM26001` solo verifica contrato y no completa elegibilidad de préstamo.
- La E2E de Grupo 2 para la API de multas de Biblioteca se completó. Las APIs de INT-02/03 de Colecturía (Grupo 5) continúan en stub y requieren contrato.
- Grupo 7 publicó contrato para INT-04, pero aún falta probar envío iniciado desde Biblioteca y recepción; mantener stub hasta completar esa validación.
- INT-09 con editoriales y PNF-03/04/05 se dejan diferidos según guía Etapa 3.
- El despliegue en máquinas físicamente independientes y TLS institucional requieren infraestructura y certificados del ecosistema.

## 6. Repositorio y reproducción

Ver `README.md`. El repositorio debe excluir `.env`, `.env.runtime`, `.env.testing`, `certs/` privados, `node_modules/`, `backups/` y `evidence/runtime/` generados. Incluir `.env.example`, scripts, fuentes y documentación de reproducibilidad.

## 7. Control de versión del informe

Este documento es un borrador de trabajo. La versión final se generará después de ejecutar todas las suites, protocolos y capturar evidencia real. La misma versión final deberá exportarse a DOCX y PDF.
