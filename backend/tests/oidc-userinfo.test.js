import test from 'node:test';
import assert from 'node:assert/strict';
import { readCampusUserInfo } from '../src/utils/oidc-userinfo.js';
import { requiredOidcScopes } from '../src/utils/oidc-scopes.js';

test('siempre solicita openid y profile y conserva los scopes existentes', () => {
  assert.deepEqual(requiredOidcScopes('openid email'), ['openid', 'email', 'profile']);
});

test('usa institutional_id de UserInfo sin modificarlo ni reemplazarlo', () => {
  const result = readCampusUserInfo({ sub: 'campus-sub-1', institutional_id: '  EST-24001  ', codigo: 'NO-USAR' }, 'campus-sub-1');
  assert.equal(result.institutionalId, 'EST-24001');
  assert.equal(result.profile.sub, 'campus-sub-1');
});

test('institutional_id ausente o vacío queda no disponible y no usa card_code ni codigo', () => {
  const withoutField = readCampusUserInfo({ sub: 'campus-sub-1', card_code: 'CARD-1', codigo: 'EST-1' }, 'campus-sub-1');
  const emptyField = readCampusUserInfo({ sub: 'campus-sub-1', institutional_id: '  ', card_code: 'CARD-1' }, 'campus-sub-1');
  assert.equal(withoutField.institutionalId, null);
  assert.equal(emptyField.institutionalId, null);
});

test('rechaza UserInfo cuando sub no coincide con el ID token verificado', () => {
  assert.throws(
    () => readCampusUserInfo({ sub: 'different-sub', institutional_id: 'EST-24001' }, 'verified-sub'),
    error => error.errorCode === 'IDENTITY_PROFILE_MISMATCH' && error.status === 401
  );
});
