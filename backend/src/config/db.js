import fs from 'node:fs';
import mysql from 'mysql2/promise';
import { AppError } from '../utils/errors.js';
import { env } from './env.js';

const ssl = env.DB_SSL ? {
  rejectUnauthorized: true,
  ...(env.DB_CA_CERT_PATH ? { ca: fs.readFileSync(env.DB_CA_CERT_PATH, 'utf8') } : {})
} : undefined;

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  enableKeepAlive: true,
  timezone: 'Z',
  decimalNumbers: true,
  ssl
});

function mapDatabaseError(err) {
  if (err instanceof AppError) return err;
  if (err?.code === 'ER_DUP_ENTRY' || err?.code === 'ER_LOCK_DEADLOCK' || err?.code === 'ER_LOCK_WAIT_TIMEOUT') {
    return new AppError(409, 'RESOURCE_CONFLICT', 'La operación entra en conflicto con el estado actual del recurso.');
  }
  if (['ECONNREFUSED','ETIMEDOUT','PROTOCOL_CONNECTION_LOST','ECONNRESET','ER_CON_COUNT_ERROR','EHOSTUNREACH'].includes(err?.code)) {
    return new AppError(503, 'DATABASE_UNAVAILABLE', 'La base de datos no está disponible temporalmente.');
  }
  return err;
}

export async function query(sql, params = []) {
  if (env.TESTING_ENABLED && env.NODE_ENV !== 'production' && process.env.DATABASE_STUB_FAILURE === '1') {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Falla de base de datos inyectada para pruebas de laboratorio.');
  }
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (err) { throw mapDatabaseError(err); }
}

export async function withTransaction(work) {
  if (env.TESTING_ENABLED && env.NODE_ENV !== 'production' && process.env.DATABASE_STUB_FAILURE === '1') {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Falla de base de datos inyectada para pruebas de laboratorio.');
  }
  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    if (conn) { try { await conn.rollback(); } catch {} }
    throw mapDatabaseError(err);
  } finally {
    if (conn) conn.release();
  }
}

export async function databaseHealth() {
  await pool.query('SELECT 1');
  return true;
}
