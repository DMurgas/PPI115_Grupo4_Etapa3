import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const backendRoot = fileURLToPath(new URL('..', import.meta.url));
const requiredOidc = [
  'IDP_ISSUER_URL',
  'IDP_JWKS_URL',
  'IDP_AUTHORIZATION_URL',
  'IDP_TOKEN_URL',
  'IDP_USERINFO_URL',
  'IDP_CLIENT_ID',
  'IDP_REDIRECT_URI',
  'IDP_AUDIENCE'
];

function runEnv(overrides = {}, unset = []) {
  const env = {
    ...process.env,
    DOTENV_CONFIG_PATH: join(tmpdir(), 'ppi115-oidc-intentionally-missing.env'),
    NODE_ENV: 'test',
    AUTH_MODE: 'oidc',
    IDP_PROFILE_MODE: 'userinfo',
    IDP_ISSUER_URL: 'https://idp.example.test',
    IDP_JWKS_URL: 'https://idp.example.test/.well-known/jwks.json',
    IDP_AUTHORIZATION_URL: 'https://idp.example.test/oidc/authorize',
    IDP_TOKEN_URL: 'https://idp.example.test/oidc/token',
    IDP_USERINFO_URL: 'https://idp.example.test/oidc/userinfo',
    IDP_CLIENT_ID: 'biblioteca-g04',
    IDP_REDIRECT_URI: 'https://biblioteca.example.test/api/v1/auth/callback',
    IDP_AUDIENCE: 'campus-api',
    ...overrides
  };
  for (const key of unset) delete env[key];
  return spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import('./src/config/env.js')"],
    { cwd: backendRoot, env, encoding: 'utf8' }
  );
}

test('OIDC rechaza el arranque cuando falta configuración institucional', () => {
  const result = runEnv({}, requiredOidc);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr + result.stdout, /AUTH_MODE=oidc requiere configuración explícita/);
});

test('OIDC rechaza URL no absolutas o inválidas', () => {
  const result = runEnv({ IDP_JWKS_URL: '/.well-known/jwks.json' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr + result.stdout, /IDP_JWKS_URL debe ser una URL absoluta válida/);
});

test('OIDC acepta configuración completa en entorno de pruebas', () => {
  const result = runEnv();
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('producción rechaza endpoints OIDC que no usen HTTPS', () => {
  const result = runEnv({
    NODE_ENV: 'production',
    APP_BASE_URL: 'https://biblioteca.example.test',
    DB_PASSWORD: 'test-only-not-a-real-secret',
    CARD_API_MODE: 'http',
    COLECTURIA_MODE: 'http',
    MESSAGING_MODE: 'http',
    IDP_ISSUER_URL: 'http://idp.example.test'
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr + result.stdout, /IDP_ISSUER_URL debe usar HTTPS en production/);
});

test('producción acepta endpoints OIDC HTTPS y adaptadores externos configurados', () => {
  const result = runEnv({
    NODE_ENV: 'production',
    APP_BASE_URL: 'https://biblioteca.example.test',
    DB_PASSWORD: 'test-only-not-a-real-secret',
    CARD_API_MODE: 'http',
    COLECTURIA_MODE: 'http',
    MESSAGING_MODE: 'http'
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
