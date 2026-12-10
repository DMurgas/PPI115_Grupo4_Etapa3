import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

export async function resetSeed() {
  if (!env.TESTING_ENABLED || env.NODE_ENV === 'production') throw new Error('Reset bloqueado: solo entorno local/test con TESTING_ENABLED=true.');
  if (env.DB_NAME !== env.DB_SEED_NAME || !/_test$/i.test(env.DB_SEED_NAME)) {
    throw new Error('Reset bloqueado: DB_NAME y DB_SEED_NAME deben apuntar al mismo esquema aislado cuyo nombre termina en _test.');
  }
  const conn = await mysql.createConnection({
    host:env.DB_SEED_HOST, port:env.DB_SEED_PORT, database:env.DB_SEED_NAME,
    user:env.DB_SEED_USER, password:env.DB_SEED_PASSWORD, multipleStatements:true
  });
  try {
    await conn.query(`SET FOREIGN_KEY_CHECKS=0;
      DELETE FROM publisher_exchange_events;
      DELETE FROM notification_events;
      DELETE FROM external_integration_events;
      DELETE FROM audit_events;
      DELETE FROM returns;
      DELETE FROM renewal_requests;
      DELETE FROM library_fines;
      DELETE FROM loans;
      DELETE FROM reservations;
      DELETE FROM material_authors;
      DELETE FROM copies;
      DELETE FROM bibliographic_materials;
      DELETE FROM authors;
      DELETE FROM publishers;
      DELETE FROM user_roles;
      DELETE FROM users;
      DELETE FROM roles;
      SET FOREIGN_KEY_CHECKS=1;`);
    const here = path.dirname(fileURLToPath(import.meta.url));
    const sqlPath = path.resolve(here, '../../seeds/seed.sql');
    await conn.query(await fs.readFile(sqlPath, 'utf8'));
  } finally { await conn.end(); }
}
