import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isOidcStateBound,
  oidcStateCookieName,
  readCookie
} from '../src/utils/oidc-state.js';

const validState = 'a'.repeat(43);

test('genera una cookie de estado solo para valores base64url de 32 bytes', () => {
  assert.equal(oidcStateCookieName(validState), `oidc_state_${validState}`);
  assert.equal(oidcStateCookieName('short'), null);
  assert.equal(oidcStateCookieName('a'.repeat(42) + '!'), null);
});

test('lee la cookie correcta sin confundir nombres similares', () => {
  const header = `other=value; oidc_state_${validState}=${validState}; final=ok`;
  assert.equal(readCookie(header, `oidc_state_${validState}`), validState);
  assert.equal(readCookie(header, 'oidc_state'), '');
});

test('decodifica cookies escapadas y tolera cabeceras ausentes o malformadas', () => {
  assert.equal(readCookie('sample=a%2Fb', 'sample'), 'a/b');
  assert.equal(readCookie('sample=%E0%A4%A', 'sample'), '');
  assert.equal(readCookie(undefined, 'sample'), '');
});

test('vincula el state del callback al valor guardado en la cookie', () => {
  assert.equal(isOidcStateBound(validState, validState), true);
  assert.equal(isOidcStateBound(validState, 'b'.repeat(43)), false);
  assert.equal(isOidcStateBound(validState, ''), false);
  assert.equal(isOidcStateBound('', validState), false);
});
