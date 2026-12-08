import { app } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { redis, connectRedis } from './config/redis.js';

let server;
async function start() {
  await pool.query('SELECT 1');
  await connectRedis();
  server = app.listen(env.APP_PORT, '0.0.0.0', () => {
    console.log(JSON.stringify({ event:'api_started', port:env.APP_PORT, node_id:env.NODE_ID, auth_mode:env.AUTH_MODE }));
  });
}
async function shutdown(signal) {
  console.log(`Recibida señal ${signal}; cerrando servicios.`);
  if (server) await new Promise(resolve => server.close(resolve));
  try { await redis.quit(); } catch {}
  try { await pool.end(); } catch {}
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
start().catch(err => { console.error('No se pudo iniciar la API:', err.message); process.exit(1); });
