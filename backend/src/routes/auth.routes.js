import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { redis, redisKey } from '../config/redis.js';
import { requireAuth, resolveOidcLocalUser, revokeCurrentToken } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { createOidcAuthorizationUrl, consumeOidcState, exchangeOidcCode } from '../adapters/idp.adapter.js';
import { createDevToken } from '../utils/dev-token.js';
import { oidcStateCookieName, readCookie, isOidcStateBound } from '../utils/oidc-state.js';

export const authRouter = Router();

const SESSION_COOKIE = 'biblioteca_session';
const SESSION_COOKIE_PATH = '/api/v1';

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: SESSION_COOKIE_PATH
  };
}

authRouter.get('/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    institutional_login_enabled: env.AUTH_MODE === 'oidc',
    lab_login_enabled: env.AUTH_MODE === 'stub' && env.NODE_ENV !== 'production',
    canonical_origin: new URL(env.APP_BASE_URL).origin
  });
});

// Inicio OIDC Authorization Code + PKCE. Redis comparte state/nonce/verifier entre nodos.
authRouter.get('/login', asyncHandler(async (req, res) => {
  if (env.AUTH_MODE !== 'oidc') {
    return res.status(409).json({ error_code: 'OIDC_NOT_ENABLED', mensaje: 'El inicio institucional todavía no está habilitado.', detalle: null });
  }
  const { url, state } = await createOidcAuthorizationUrl();
  const cookieName = oidcStateCookieName(state);
  if (!cookieName) throw new AppError(500, 'OIDC_STATE_INVALID', 'No se pudo generar un estado OIDC válido.');
  res.setHeader('Cache-Control', 'no-store');
  res.cookie(cookieName, state, {
    ...sessionCookieOptions(),
    path: '/api/v1/auth/callback',
    maxAge: 5 * 60 * 1000
  });
  res.redirect(302, url);
}));

authRouter.get('/callback', async (req, res) => {
  if (env.AUTH_MODE !== 'oidc') {
    return res.status(409).json({ error_code: 'OIDC_NOT_ENABLED', mensaje: 'El inicio institucional todavía no está habilitado.', detalle: null });
  }

  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const stateCookie = oidcStateCookieName(state);
  const cookieState = stateCookie ? readCookie(req.headers.cookie, stateCookie) : '';
  if (stateCookie) {
    res.clearCookie(stateCookie, {
      ...sessionCookieOptions(),
      path: '/api/v1/auth/callback'
    });
  }

  try {
    if (!isOidcStateBound(state, cookieState)) {
      throw new AppError(400, 'OIDC_STATE_INVALID', 'El estado OIDC no corresponde al navegador que inició el acceso.');
    }
    const stateData = await consumeOidcState(state);
    if (req.query.error) throw new AppError(401, 'IDENTITY_PROVIDER_REJECTED', 'Campus rechazó la autenticación.');
    if (typeof req.query.code !== 'string' || !req.query.code) {
      throw new AppError(400, 'OIDC_CODE_MISSING', 'No se recibió el código de autorización.');
    }

    const identity = await exchangeOidcCode({
      code: req.query.code,
      verifier: stateData.verifier,
      nonce: stateData.nonce
    });

    // Las cuentas externas pueden entrar por su rol Campus sin crear filas locales.
    // Solo se usa una cuenta local si ya existe un vínculo exacto issuer + sub.
    await resolveOidcLocalUser(identity.issuer, identity.subject, identity);

    const sessionId = crypto.randomBytes(32).toString('base64url');
    const ttl = Math.max(1, identity.expiresAt - Math.floor(Date.now() / 1000));
    try {
      await redis.set(redisKey(`session:${sessionId}`), JSON.stringify(identity), { EX: ttl });
    } catch {
      throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'No fue posible crear la sesión compartida.');
    }

    res.setHeader('Cache-Control', 'no-store');
    res.cookie(SESSION_COOKIE, sessionId, { ...sessionCookieOptions(), maxAge: ttl * 1000 });
    return res.redirect(303, `${env.APP_BASE_URL}/`);
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    const allowedCodes = new Set([
      'OIDC_STATE_INVALID', 'IDENTITY_PROVIDER_REJECTED', 'OIDC_CODE_MISSING',
      'IDENTITY_PROVIDER_NOT_CONFIGURED', 'IDENTITY_PROVIDER_UNAVAILABLE',
      'UPSTREAM_INVALID_RESPONSE', 'TOKEN_INVALID', 'TOKEN_EXPIRED',
      'IDENTITY_PROFILE_REJECTED', 'IDENTITY_PROFILE_MISMATCH',
      'IDENTITY_NOT_AUTHORIZED', 'IDENTITY_ROLE_AMBIGUOUS', 'SESSION_STORE_UNAVAILABLE'
    ]);
    const code = allowedCodes.has(error?.errorCode) ? error.errorCode : 'IDENTITY_PROVIDER_UNAVAILABLE';
    const target = new URL('/', env.APP_BASE_URL);
    target.searchParams.set('auth_error', code);
    return res.redirect(303, target.toString());
  }
});

authRouter.post('/dev-token', asyncHandler(async (req, res) => {
  if (env.AUTH_MODE !== 'stub' || env.NODE_ENV === 'production') throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Ruta no disponible.');
  const parsed = z.object({ institutional_id: z.string().min(3).max(30) }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'Debe indicar institutional_id.');
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: await createDevToken(parsed.data.institutional_id) });
}));

authRouter.get('/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ success: true, data: {
    institutional_id: req.user.institutional_id,
    full_name: req.user.full_name,
    user_type: req.user.user_type,
    roles: req.user.roles,
    campus_roles: req.user.campusRoles || [],
    local_account_linked: Boolean(req.user.user_id),
    card_code_associated: Boolean(req.user.card_code),
      card_linking_available: env.CARD_API_MODE === 'http',
      card_stub_allow_unlinked: env.CARD_API_MODE === 'stub' && env.CARD_STUB_ALLOW_UNLINKED
  }});
}));

authRouter.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  await revokeCurrentToken(req);
  if (env.AUTH_MODE === 'oidc') res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ success: true, data: { revoked: true, message: 'Sesión revocada en el Almacén de Sesiones compartido.' } });
}));
