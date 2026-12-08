import { createDevToken } from './utils/dev-token.js';
import { connectRedis, redis } from './config/redis.js';
import { pool } from './config/db.js';
const institutionalId = process.argv[2] || 'BIB-001';
try {
  await connectRedis();
  const token = await createDevToken(institutionalId);
  console.log(token.access_token);
} catch (err) {
  console.error(err.message);
  process.exitCode=1;
} finally {
  try { await redis.quit(); } catch {}
  try { await pool.end(); } catch {}
}
