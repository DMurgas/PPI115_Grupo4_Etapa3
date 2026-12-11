import crypto from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { redis, redisKey } from '../config/redis.js';
import { AppError } from '../utils/errors.js';

const b64url = value => Buffer.from(value).toString('base64url');
const CAMPUS_ROLE_MAP = new Map([
  ['ESTUDIANTE', 'ESTUDIANTE'],
  ['DOCENTE', 'DOCENTE'],
  ['BIBLIOTECARIO', 'BIBLIOTECARIO'],
  ['DIRECTOR_BIBLIOTECA', 'DIRECTOR_BIBLIOTECA'],
  ['G04_BIBLIOTECARIO', 'BIBLIOTECARIO'],
  ['G04_DIRECTOR_BIBLIOTECA', 'DIRECTOR_BIBLIOTECA']
]);
let jwks;

function getJwks() {
  if (!jwks) jwks = createRemoteJWKSet(new URL(env.IDP_JWKS_URL), { timeoutDuration: env.HTTP_TIMEOUT_MS });
  return jwks;
}

function formEncode(value) {
  return new URLSearchParams([['value', value]]).toString().slice('value='.length);
}

function authorizedCampusRoles(profile) {
  const rawRoles = [
    ...(Array.isArray(profile.roles) ? profile.roles : []),
    profile.rol,
    profile.role
  ];
  return [...new Set(rawRoles
    .filter(role => typeof role === 'string')
    .map(role => CAMPUS_ROLE_MAP.get(role.trim().toUpperCase()))
    .filter(Boolean))];
}

function primaryLibraryUserType(roles) {
  const priorities = [
    ['DIRECTOR_BIBLIOTECA', 'DIRECTOR'],
    ['BIBLIOTECARIO', 'BIBLIOTECARIO'],
    ['DOCENTE', 'DOCENTE'],
    ['ESTUDIANTE', 'ESTUDIANTE']
  ];
  return priorities.find(([role]) => roles.includes(role))?.[1] || null;
}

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
  // Campus keeps its own browser SSO cookie after Biblioteca logs out. This
  // requests the credential screen instead of silently reusing that session.
  url.searchParams.set('prompt', 'login');
  url.searchParams.set('state', state);
  url.searchParams.set('nonce', nonce);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return { url: url.toString(), state };
}

export async function exchangeOidcCode({ code, verifier, nonce }) {
  if (!env.IDP_TOKEN_URL || !env.IDP_JWKS_URL || !env.IDP_CLIENT_ID || !env.IDP_CLIENT_SECRET) {
    throw new AppError(503, 'IDENTITY_PROVIDER_NOT_CONFIGURED', 'Falta configuración del cliente OIDC de Campus.');
  }

  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: env.IDP_REDIRECT_URI,
    code_verifier: verifier
  });
  const basicCredentials = Buffer.from(
    `${formEncode(env.IDP_CLIENT_ID)}:${formEncode(env.IDP_CLIENT_SECRET)}`
  ).toString('base64');

  let tokenResponse;
  try {
    const response = await fetch(env.IDP_TOKEN_URL, {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: `Basic ${basicCredentials}`,
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json'
      },
      body: form,
      signal: AbortSignal.timeout(env.HTTP_TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`Token endpoint HTTP ${response.status}`);
    tokenResponse = await response.json();
  } catch {
    throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'No fue posible completar el intercambio del código OIDC.');
  }

  if (!tokenResponse?.access_token || !tokenResponse?.id_token || String(tokenResponse.token_type || '').toLowerCase() !== 'bearer') {
    throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'Campus no devolvió tokens OIDC válidos.');
  }

  let idClaims;
  try {
    const verified = await jwtVerify(tokenResponse.id_token, getJwks(), {
      issuer: env.IDP_ISSUER_URL,
      audience: env.IDP_CLIENT_ID,
      algorithms: ['RS256'],
      clockTolerance: env.IDP_CLOCK_SKEW_SECONDS
    });
    idClaims = verified.payload;
    const audiences = Array.isArray(idClaims.aud) ? idClaims.aud : [idClaims.aud];
    if (idClaims.azp && idClaims.azp !== env.IDP_CLIENT_ID) throw new Error('authorized party mismatch');
    if (audiences.length > 1 && idClaims.azp !== env.IDP_CLIENT_ID) throw new Error('authorized party missing');
    if (!idClaims.sub || idClaims.nonce !== nonce) throw new Error('invalid subject or nonce');
  } catch (error) {
    if (error?.code === 'ERR_JWKS_TIMEOUT' || error?.code === 'ERR_JWKS_NO_MATCHING_KEY') {
      throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'No fue posible verificar la firma con las claves de Campus.');
    }
    throw new AppError(401, 'TOKEN_INVALID', 'El ID token no pasó las validaciones de firma, issuer, audiencia, vigencia o nonce.');
  }

  const profile = await fetchOidcUserInfo(tokenResponse.access_token);
  if (profile.sub !== idClaims.sub) {
    throw new AppError(401, 'IDENTITY_PROFILE_MISMATCH', 'El perfil de Campus no corresponde al sujeto autenticado.');
  }
  const institutionalId = String(profile.institutional_id || profile.preferred_username || profile.username || profile.codigo || '').trim() || null;
  const roles = authorizedCampusRoles(profile);
  const userType = primaryLibraryUserType(roles);
  if (!roles.length || !userType) {
    throw new AppError(403, 'IDENTITY_NOT_AUTHORIZED', 'La cuenta de Campus no tiene un rol autorizado para Biblioteca.');
  }

  const now = Math.floor(Date.now() / 1000);
  const accessExpiry = Number(tokenResponse.expires_in) > 0 ? now + Number(tokenResponse.expires_in) : Number.POSITIVE_INFINITY;
  const expiresAt = Math.min(Number(idClaims.exp) || 0, accessExpiry, now + env.SESSION_TTL_SECONDS);
  if (expiresAt <= now) throw new AppError(401, 'TOKEN_EXPIRED', 'La autenticación de Campus ya expiró.');

  return {
    issuer: env.IDP_ISSUER_URL,
    subject: String(idClaims.sub),
    expiresAt,
    institutionalId,
    fullName: String(profile.name || profile.full_name || profile.given_name || institutionalId || 'Usuario de Campus').slice(0, 150),
    email: profile.email ? String(profile.email).slice(0, 190) : null,
    userType,
    roles
  };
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
      redirect: 'error',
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
