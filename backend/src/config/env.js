import 'dotenv/config';
import { z } from 'zod';

const bool = z.string().optional().transform(v => v === undefined ? false : ['1','true','yes','on'].includes(v.toLowerCase()));
const optionalUrl = z.string().optional().transform(v => v?.trim() || '');

const schema = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  APP_ENV: z.enum(['internet','intranet','local']).default('local'),
  APP_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ID: z.string().default('node-local'),
  APP_BASE_URL: z.string().default('http://localhost:8080'),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().default(3306),
  DB_NAME: z.string().default('biblioteca_ues'),
  DB_USER: z.string().default('biblioteca_app'),
  DB_PASSWORD: z.string().default(''),
  DB_SSL: bool,
  DB_CA_CERT_PATH: z.string().optional().default(''),
  DB_CONNECTION_LIMIT: z.coerce.number().int().min(2).max(100).default(10),
  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
  REDIS_USERNAME: z.string().default('biblioteca_app'),
  REDIS_PASSWORD: z.string().optional().default(''),
  REDIS_TLS: bool,
  REDIS_CA_CERT_PATH: z.string().optional().default(''),
  REDIS_KEY_PREFIX: z.string().default('biblioteca'),
  SESSION_TTL_SECONDS: z.coerce.number().int().min(60).default(3600),
  AUTH_MODE: z.enum(['stub','oidc']).default('stub'),
  JWT_DEV_SECRET: z.string().default(''),
  JWT_ISSUER: z.string().default('biblioteca-local'),
  JWT_AUDIENCE: z.string().default('biblioteca-api'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  IDP_ISSUER_URL: optionalUrl,
  IDP_JWKS_URL: optionalUrl,
  IDP_USERINFO_URL: optionalUrl,
  IDP_PROFILE_MODE: z.enum(['claims','userinfo']).default('userinfo'),
  IDP_AUTHORIZATION_URL: optionalUrl,
  IDP_TOKEN_URL: optionalUrl,
  IDP_CLIENT_ID: z.string().optional().default(''),
  IDP_CLIENT_SECRET: z.string().optional().default(''),
  IDP_REDIRECT_URI: z.string().optional().default(''),
  IDP_SCOPES: z.string().default('openid profile email'),
  IDP_AUDIENCE: z.string().optional().default(''),
  IDP_CLOCK_SKEW_SECONDS: z.coerce.number().int().min(0).max(300).default(60),
  AUTH_AUTO_PROVISION: bool,
  CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:8080,http://127.0.0.1:8080'),
  HTTP_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(5000),
  HTTP_RETRY_ATTEMPTS: z.coerce.number().int().min(0).max(2).default(1),
  HTTP_RETRY_POST_WITH_IDEMPOTENCY: bool,
  CARD_API_MODE: z.enum(['stub','http']).default('stub'),
  CARD_STUB_ALLOW_UNLINKED: bool,
  CARD_API_BASE_URL: optionalUrl,
  CARD_API_TOKEN: z.string().optional().default(''),
  CARD_API_PATH_TEMPLATE: z.string().default('/carnes/{codigo}/vigencia'),
  CARD_API_VERIFY_PATH_TEMPLATE: z.string().default('/carnes/{codigo}/verificacion'),
  CARD_CA_CERT_PATH: z.string().optional().default(''),
  CARD_STUB_FIXTURES_JSON: z.string().default('{}'),
  COLECTURIA_MODE: z.enum(['stub','http']).default('stub'),
  COLECTURIA_BASE_URL: optionalUrl,
  COLECTURIA_API_KEY: z.string().optional().default(''),
  COLECTURIA_API_TOKEN: z.string().optional().default(''),
  COLECTURIA_CA_CERT_PATH: z.string().optional().default(''),
  COLECTURIA_SOLVENCY_PATH: z.string().optional().default(''),
  COLECTURIA_FINE_PATH: z.string().optional().default(''),
  MESSAGING_MODE: z.enum(['stub','http']).default('stub'),
  MESSAGING_BASE_URL: optionalUrl,
  MESSAGING_API_TOKEN: z.string().optional().default(''),
  MESSAGING_CA_CERT_PATH: z.string().optional().default(''),
  MESSAGING_SEND_PATH: z.string().optional().default(''),
  G2_SERVICE_TOKEN: z.string().optional().default(''),
  G2_SERVICE_TOKENS_JSON: z.string().default('{}'),
  TESTING_ENABLED: bool,
  TEST_RESET_KEY: z.string().optional().default(''),
  DB_SEED_HOST: z.string().optional().default('db'),
  DB_SEED_PORT: z.coerce.number().int().default(3306),
  DB_SEED_NAME: z.string().optional().default('biblioteca_ues'),
  DB_SEED_USER: z.string().optional().default('biblioteca_seed'),
  DB_SEED_PASSWORD: z.string().optional().default(''),
  DEFAULT_LOAN_DAYS_INTERNAL: z.coerce.number().int().min(1).max(365).default(1),
  DEFAULT_LOAN_DAYS_EXTERNAL: z.coerce.number().int().min(1).max(365).default(14),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300)
}).passthrough();

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Configuración inválida:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
export const corsOrigins = env.CORS_ALLOWED_ORIGINS.split(',').map(x => x.trim()).filter(Boolean);

function requireOidcConfiguration() {
  const required = [
    'IDP_ISSUER_URL',
    'IDP_JWKS_URL',
    'IDP_AUTHORIZATION_URL',
    'IDP_TOKEN_URL',
    'IDP_USERINFO_URL',
    'IDP_CLIENT_ID',
    'IDP_CLIENT_SECRET',
    'IDP_REDIRECT_URI'
  ];
  const missing = required.filter(key => !String(env[key] || '').trim());
  if (missing.length) {
    throw new Error(`AUTH_MODE=oidc requiere configuración explícita: ${missing.join(', ')}.`);
  }
  if (env.IDP_PROFILE_MODE !== 'userinfo') {
    throw new Error('El inicio institucional de Campus requiere IDP_PROFILE_MODE=userinfo.');
  }
  for (const key of ['IDP_ISSUER_URL','IDP_JWKS_URL','IDP_AUTHORIZATION_URL','IDP_TOKEN_URL','IDP_USERINFO_URL','IDP_REDIRECT_URI']) {
    try { new URL(env[key]); }
    catch { throw new Error(`${key} debe ser una URL absoluta válida.`); }
  }
  const redirect = new URL(env.IDP_REDIRECT_URI);
  if (new URL(env.APP_BASE_URL).protocol !== 'https:') {
    throw new Error('El inicio OIDC requiere APP_BASE_URL por HTTPS para proteger la cookie de sesión.');
  }
  if (redirect.pathname !== '/api/v1/auth/callback' || redirect.search || redirect.hash) {
    throw new Error('IDP_REDIRECT_URI debe ser el callback exacto /api/v1/auth/callback sin query ni fragmento.');
  }
  if (new URL(env.APP_BASE_URL).origin !== redirect.origin) {
    throw new Error('APP_BASE_URL e IDP_REDIRECT_URI deben usar el mismo origen canónico.');
  }
  for (const key of ['IDP_ISSUER_URL','IDP_JWKS_URL','IDP_AUTHORIZATION_URL','IDP_TOKEN_URL','IDP_USERINFO_URL']) {
    if (new URL(env[key]).protocol !== 'https:') throw new Error(`${key} debe usar HTTPS.`);
  }
}

if (env.AUTH_MODE === 'oidc') requireOidcConfiguration();

if (env.NODE_ENV === 'production') {
  if (!env.DB_PASSWORD) throw new Error('Falta DB_PASSWORD en entorno production.');
  if (env.AUTH_MODE === 'stub') throw new Error('AUTH_MODE=stub está prohibido en production. Configure OIDC.');
  if (env.APP_BASE_URL.startsWith('http://')) throw new Error('APP_BASE_URL debe usar HTTPS en production.');
  for (const key of ['IDP_ISSUER_URL','IDP_JWKS_URL','IDP_AUTHORIZATION_URL','IDP_TOKEN_URL','IDP_USERINFO_URL','IDP_REDIRECT_URI']) {
    if (new URL(env[key]).protocol !== 'https:') throw new Error(`${key} debe usar HTTPS en production.`);
  }
  if (env.CARD_API_MODE === 'stub' || env.COLECTURIA_MODE === 'stub' || env.MESSAGING_MODE === 'stub') {
    throw new Error('Los stubs externos están prohibidos en production. Configure los adaptadores reales.');
  }
}
