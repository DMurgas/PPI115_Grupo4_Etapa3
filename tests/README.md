# Pruebas Etapa 3

- `ST-01_datasets.csv`, `ST-02_datasets.csv`, `ST-04_datasets.csv`, `ST-07_datasets.csv`, `ST-10_datasets.csv`: datasets originales de Etapa 2 copiados sin modificar.
- `../backend/tests/st-suites.test.js`: pruebas Node.js `node:test` + Supertest; restaura la semilla antes de cada test.
- `pnf/`: protocolos PNF-01, PNF-02 y PNF-06; se ejecutan desde el host con Docker Compose.

Los resultados no se escriben en los CSV de diseño. Ejecutar primero y guardar salidas/reportes en `evidence/runtime/`; esta carpeta está ignorada por Git porque contiene evidencias generadas en cada entorno.
