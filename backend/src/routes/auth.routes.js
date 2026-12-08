import { Router } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { redis, redisKey } from '../config/redis.js';
import { requireAuth, revokeCurrentToken } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { createOidcAuthorizationUrl, consumeOidcState } from '../adapters/idp.adapter.js';
import { createDevToken } from '../utils/dev-token.js';
import { oidcStateCookieName, readCookie, isOidcStateBound } from '../utils/oidc-state.js';

export const authRouter = Router();

// Inicio OIDC Authorization Code + PKCE. Redis conserva state/nonce/verifier compartidos entre nodos.
authRouter.get('/login', asyncHandler(async (req, res) => {
  if (env.AUTH_MODE !== 'oidc') {
    if (env.TESTING_ENABLED && env.NODE_ENV !== 'production' && process.env.IDP_STUB_FAILURE === '1') throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'Falla del IdP inyectada para pruebas de laboratorio.');
    return res.status(409).json({ error_code:'OIDC_NOT_ENABLED', mensaje:'El inicio OIDC no está habilitado en modo stub.', detalle:null });
  }
  const { url, state } = await createOidcAuthorizationUrl();
  const cookieName = oidcStateCookieName(state);
  if (!cookieName) throw new AppError(500, 'OIDC_STATE_INVALID', 'No se pudo generar un estado OIDC válido.');
  res.cookie(cookieName, state, {
    httpOnly: true,
    secure: env.APP_BASE_URL.startsWith('https://'),
    sameSite: 'lax',
    path: '/api/v1/auth/callback',
    maxAge: 5 * 60 * 1000
  });
  res.redirect(302, url);
}));

authRouter.get('/callback', asyncHandler(async (req, res) => {
  if (env.AUTH_MODE !== 'oidc') throw new AppError(409, 'OIDC_NOT_ENABLED', 'OIDC no está habilitado.');
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const cookieName = oidcStateCookieName(state);
  const cookieState = cookieName ? readCookie(req.headers.cookie, cookieName) : '';
  if (cookieName) {
    res.clearCookie(cookieName, {
      httpOnly: true,
      secure: env.APP_BASE_URL.startsWith('https://'),
      sameSite: 'lax',
      path: '/api/v1/auth/callback'
    });
  }
  if (!isOidcStateBound(state, cookieState)) {
    throw new AppError(400, 'OIDC_STATE_INVALID', 'El estado OIDC no corresponde al navegador que inició el acceso.');
  }
  const stateData = await consumeOidcState(state);
  if (req.query.error) throw new AppError(401, 'IDENTITY_PROVIDER_REJECTED', 'El proveedor de identidad rechazó la autenticación.');
  if (!req.query.code) throw new AppError(400, 'OIDC_CODE_MISSING', 'No se recibió el código de autorización.');
  if (!env.IDP_TOKEN_URL || !env.IDP_JWKS_URL) throw new AppError(503, 'IDENTITY_PROVIDER_NOT_CONFIGURED', 'Falta configurar token endpoint o JWKS.');
  const form = new URLSearchParams({
    grant_type:'authorization_code', code:String(req.query.code), redirect_uri:env.IDP_REDIRECT_URI,
    client_id:env.IDP_CLIENT_ID, code_verifier:stateData.verifier
  });
  if (env.IDP_CLIENT_SECRET) form.set('client_secret', env.IDP_CLIENT_SECRET);
  let tokenResponse;
  try {
    const response = await fetch(env.IDP_TOKEN_URL, {
      method:'POST', headers:{ 'content-type':'application/x-www-form-urlencoded', accept:'application/json' }, body:form,
      signal:AbortSignal.timeout(env.HTTP_TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`Token endpoint HTTP ${response.status}`);
    tokenResponse = await response.json();
  } catch {
    throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'No fue posible completar el intercambio del código OIDC.');
  }
  if (!tokenResponse.access_token || !tokenResponse.id_token) throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'El proveedor no devolvió access_token e id_token.');
  const keyset = createRemoteJWKSet(new URL(env.IDP_JWKS_URL), { timeoutDuration:env.HTTP_TIMEOUT_MS });
  let accessClaims;
  try {
    const idVerified = await jwtVerify(tokenResponse.id_token, keyset, {
      issuer:env.IDP_ISSUER_URL, audience:env.IDP_CLIENT_ID, clockTolerance:env.IDP_CLOCK_SKEW_SECONDS
    });
    if (idVerified.payload.nonce !== stateData.nonce) throw new Error('nonce mismatch');
    // El access token debe ser JWT firmado por el IdP y contener jti para revocación distribuida.
    const accessVerified = await jwtVerify(tokenResponse.access_token, keyset, {
      issuer:env.IDP_ISSUER_URL, audience:env.IDP_AUDIENCE || env.IDP_CLIENT_ID,
      clockTolerance:env.IDP_CLOCK_SKEW_SECONDS
    });
    if (accessVerified.payload.sub !== idVerified.payload.sub) throw new Error('subject mismatch');
    if (!accessVerified.payload.jti || !accessVerified.payload.exp) throw new Error('jti/exp missing');
    accessClaims = accessVerified.payload;
  } catch {
    throw new AppError(401, 'TOKEN_INVALID', 'La respuesta OIDC no pudo validarse (issuer, audience, firma, nonce o jti).');
  }
  // La sesión se registra en Redis; todos los nodos consultan este mismo almacén.
  const sessionTtl = Math.max(1, Math.min(Number(accessClaims.exp) - Math.floor(Date.now()/1000), env.SESSION_TTL_SECONDS));
  try { await redis.set(redisKey(`session:${accessClaims.jti}`), String(accessClaims.sub), { EX:sessionTtl }); }
  catch { throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'No fue posible crear la sesión compartida.'); }
  // Fragmento evita que el access token llegue al servidor en la siguiente navegación.
  res.redirect(303, `${env.APP_BASE_URL}/#access_token=${encodeURIComponent(tokenResponse.access_token)}`);
}));

authRouter.post('/dev-token', asyncHandler(async (req, res) => {
  if (env.AUTH_MODE !== 'stub' || env.NODE_ENV === 'production') throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Ruta no disponible.');
  const parsed = z.object({ institutional_id:z.string().min(3).max(30) }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'Debe indicar institutional_id.');
  res.json({ success:true, data:await createDevToken(parsed.data.institutional_id) });
}));

authRouter.get('/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ success:true, data:{
    institutional_id:req.user.institutional_id, full_name:req.user.full_name,
    user_type:req.user.user_type, roles:req.user.roles
  }});
}));

authRouter.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  await revokeCurrentToken(req);
  res.status(200).json({ success:true, data:{ revoked:true, message:'Sesión revocada en el Almacén de Sesiones compartido.' } });
}));
