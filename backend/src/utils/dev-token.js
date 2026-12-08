import crypto from 'node:crypto';
import { SignJWT } from 'jose';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { redis, redisKey } from '../config/redis.js';
import { AppError } from './errors.js';

export async function createDevToken(institutionalId, { expiresIn = env.ACCESS_TOKEN_TTL_SECONDS, expired = false, tamper = false } = {}) {
  if (env.AUTH_MODE !== 'stub' || env.NODE_ENV === 'production') throw new AppError(403, 'DEV_AUTH_DISABLED', 'La autenticación local solo está disponible en laboratorio.');
  const users = await query('SELECT user_id, institutional_id, identity_subject, full_name, user_type FROM users WHERE institutional_id=? AND status=\'ACTIVE\' LIMIT 1', [institutionalId]);
  if (!users.length) throw new AppError(404, 'USER_NOT_FOUND', 'No existe el usuario semilla.');
  const roles = await query('SELECT r.role_code FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id WHERE ur.user_id=?', [users[0].user_id]);
  const now = Math.floor(Date.now()/1000);
  const jti = crypto.randomUUID();
  const claims = {
    sub: users[0].identity_subject,
    institutional_id: users[0].institutional_id,
    name: users[0].full_name,
    user_type: users[0].user_type,
    roles: roles.map(r => r.role_code)
  };
  let token = await new SignJWT(claims).setProtectedHeader({ alg:'HS256', typ:'JWT' })
    .setIssuer(env.JWT_ISSUER).setAudience(env.JWT_AUDIENCE).setJti(jti)
    .setIssuedAt(expired ? now - 120 : now)
    .setExpirationTime(expired ? now - 60 : now + expiresIn)
    .sign(new TextEncoder().encode(env.JWT_DEV_SECRET));
  if (tamper) { const parts = token.split('.'); parts[2] = `${parts[2][0] === 'a' ? 'b' : 'a'}${parts[2].slice(1)}`; token = parts.join('.'); }
  if (!expired) {
    await redis.set(redisKey(`session:${jti}`), users[0].identity_subject, { EX:Math.min(expiresIn, env.SESSION_TTL_SECONDS) });
  }
  return { access_token:token, token_type:'Bearer', expires_in:expired?0:expiresIn, jti };
}
