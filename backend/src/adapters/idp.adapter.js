import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { redis, redisKey } from '../config/redis.js';
import { AppError } from '../utils/errors.js';

const b64url = value => Buffer.from(value).toString('base64url');
export async function createOidcAuthorizationUrl() {
  const required = [env.IDP_AUTHORIZATION_URL, env.IDP_CLIENT_ID, env.IDP_REDIRECT_URI];
  if (required.some(v => !v)) throw new AppError(503, 'IDENTITY_PROVIDER_NOT_CONFIGURED', 'Faltan endpoints o credenciales OIDC del Grupo 1/3.');
  const state = crypto.randomBytes(32).toString('base64url');
  const nonce = crypto.randomBytes(32).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  await redis.set(redisKey(`oidc-state:${state}`), JSON.stringify({ nonce, verifier }), { EX: 300 });
  const url = new URL(env.IDP_AUTHORIZATION_URL);
  url.searchParams.set('client_id', env.IDP_CLIENT_ID);
  url.searchParams.set('redirect_uri', env.IDP_REDIRECT_URI);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', env.IDP_SCOPES);
  url.searchParams.set('state', state);
  url.searchParams.set('nonce', nonce);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return { url: url.toString(), state };
}

export async function consumeOidcState(state) {
  if (!state) throw new AppError(400, 'OIDC_STATE_INVALID', 'Falta el parámetro state.');
  const key = redisKey(`oidc-state:${state}`);
  const value = await redis.getDel(key);
  if (!value) throw new AppError(400, 'OIDC_STATE_INVALID', 'El estado OIDC expiró o ya fue utilizado.');
  return JSON.parse(value);
}


// INT-05: UserInfo OIDC estándar, solo cuando los responsables del IdP confirmen
// y configuren el endpoint real. En modo claims no se inventa una ruta institucional.
export async function fetchOidcUserInfo(accessToken) {
  if (!env.IDP_USERINFO_URL) throw new AppError(503, 'IDENTITY_PROFILE_NOT_CONFIGURED', 'El endpoint de perfil INT-05 no ha sido entregado por el IdP.');
  let response;
  try {
    response = await fetch(env.IDP_USERINFO_URL, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(env.HTTP_TIMEOUT_MS)
    });
  } catch {
    throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'El endpoint de perfil del IdP no está disponible.');
  }
  if (response.status === 401 || response.status === 403) {
    throw new AppError(401, 'IDENTITY_PROFILE_REJECTED', 'El IdP rechazó la consulta del perfil institucional.');
  }
  if (!response.ok) throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'El endpoint de perfil del IdP devolvió una respuesta no satisfactoria.');
  let profile;
  try { profile = await response.json(); }
  catch { throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'El perfil del IdP no contiene JSON válido.'); }
  if (!profile || typeof profile !== 'object' || !profile.sub) {
    throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'El perfil INT-05 no contiene el atributo sub.');
  }
  return profile;
}
