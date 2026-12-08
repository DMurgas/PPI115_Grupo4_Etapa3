import fs from 'node:fs';
import { createClient } from 'redis';
import { env } from './env.js';

const socket = env.REDIS_TLS ? {
  tls: true,
  rejectUnauthorized: true,
  ...(env.REDIS_CA_CERT_PATH ? { ca: fs.readFileSync(env.REDIS_CA_CERT_PATH) } : {})
} : undefined;

export const redis = createClient({
  url: env.REDIS_URL,
  username: env.REDIS_USERNAME || undefined,
  password: env.REDIS_PASSWORD || undefined,
  socket: socket ? { tls: true, rejectUnauthorized: true, ...(socket.ca ? { ca: socket.ca } : {}) } : undefined
});
redis.on('error', err => console.error('[redis]', err.message));

export async function connectRedis() {
  if (!redis.isOpen) await redis.connect();
  await redis.ping();
}

export const redisKey = suffix => `${env.REDIS_KEY_PREFIX}:${suffix}`;

export async function redisHealth() {
  await redis.ping();
  return true;
}
