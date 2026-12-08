import test from 'node:test';
import assert from 'node:assert/strict';
import { isIsoDateOrNull } from '../src/utils/card-contract.js';

test('acepta fechas ISO válidas y null cuando el contrato lo permite', () => {
  assert.equal(isIsoDateOrNull('2026-09-01'), true);
  assert.equal(isIsoDateOrNull('2024-02-29'), true);
  assert.equal(isIsoDateOrNull(null), true);
});

test('rechaza fechas imposibles o formatos distintos a YYYY-MM-DD', () => {
  assert.equal(isIsoDateOrNull('2025-02-29'), false);
  assert.equal(isIsoDateOrNull('2026-13-01'), false);
  assert.equal(isIsoDateOrNull('2026-02-30'), false);
  assert.equal(isIsoDateOrNull('2026-09-01T00:00:00Z'), false);
  assert.equal(isIsoDateOrNull(''), false);
  assert.equal(isIsoDateOrNull(undefined), false);
  assert.equal(isIsoDateOrNull(20260901), false);
});
