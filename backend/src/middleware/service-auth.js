import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

function configuredTokens() {
  try { return JSON.parse(env.G2_SERVICE_TOKENS_JSON || '{}'); }
  catch { return {}; }
}
export function requireServiceToken(req, res, next) {
  const header = req.headers.authorization || '';
  const supplied = header.match(/^Bearer\s+(.+)$/i)?.[1] || '';
  const tokens = configuredTokens();
  if (env.G2_SERVICE_TOKEN) tokens['grupo2-carnet'] = env.G2_SERVICE_TOKEN;
  const valid = Object.values(tokens).some(value => {
    const expected = String(value || '');
    if (!expected || !supplied) return false;
    const a = Buffer.from(expected); const b = Buffer.from(supplied);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!valid) return next(new AppError(401, 'SERVICE_TOKEN_INVALID', 'Credencial de sistema consumidor inválida o ausente.'));
  req.serviceClient = 'GRUPO2_CARNET';
  next();
}
