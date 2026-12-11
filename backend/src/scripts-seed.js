import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from './config/env.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.resolve(here, '../seeds/seed.sql');
if (!env.DB_NAME.endsWith('_test')) {
  console.error('La semilla sintética solo se permite en una base aislada cuyo nombre termina en _test.');
  process.exit(1);
}
const conn = await mysql.createConnection({
  host:env.DB_HOST, port:env.DB_PORT, database:env.DB_NAME,
  user:env.DB_USER, password:env.DB_PASSWORD, multipleStatements:true
});
try {
  await conn.query(await fs.readFile(sqlPath, 'utf8'));
  console.log('Semilla sintética cargada/actualizada. Incluye usuarios DEMO y materiales de prueba.');
} catch (err) {
  console.error('No se pudo cargar la semilla:', err.message);
  process.exitCode = 1;
} finally { await conn.end(); }
