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
  IDP_PROFILE_MODE: z.enum(['claims','userinfo']).default('claims'),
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
  CARD_API_BASE_URL: optionalUrl,
  CARD_API_TOKEN: z.string().optional().default(''),
  CARD_API_PATH_TEMPLATE: z.string().default('/api/v1/carnes/{codigo}/vigencia'),
  CARD_CA_CERT_PATH: z.string().optional().default(''),
  CARD_STUB_FIXTURES_JSON: z.string().default('{}'),
  COLECTURIA_MODE: z.enum(['stub','http']).default('stub'),
  COLECTURIA_BASE_URL: optionalUrl,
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

if (env.NODE_ENV === 'production') {
  const required = ['DB_PASSWORD','JWT_DEV_SECRET'];
  // JWT_DEV_SECRET is not used in OIDC mode; it remains optional there.
  for (const key of required) {
    if (key === 'JWT_DEV_SECRET' && env.AUTH_MODE === 'oidc') continue;
    if (!env[key]) throw new Error(`Falta ${key} en entorno production.`);
  }
  if (env.AUTH_MODE === 'stub') throw new Error('AUTH_MODE=stub está prohibido en production. Configure OIDC.');
  if (env.CARD_API_MODE === 'stub' || env.COLECTURIA_MODE === 'stub' || env.MESSAGING_MODE === 'stub') {
    throw new Error('Los stubs externos están prohibidos en production. Configure los adaptadores reales.');
  }
}
