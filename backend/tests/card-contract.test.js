import test from 'node:test';
import assert from 'node:assert/strict';
import { isCompatibleCardResponse, isIsoDateOrNull } from '../src/utils/card-contract.js';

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

test('acepta la respuesta completa confirmada por Grupo 2 y sus campos adicionales', () => {
  const response = {
    codigo: 'EM26001',
    estado: 'EMITIDO',
    vigente: true,
    existe: true,
    estado_institucional: 'ACTIVO',
    tipo_titular: 'EMPLEADO',
    fecha_emision: '2026-10-03',
    fecha_vencimiento: '2027-10-03'
  };
  assert.equal(isCompatibleCardResponse(response, 'EM26001'), true);
});

test('rechaza explícitamente un carné marcado como inexistente', () => {
  const response = {
    codigo: 'EM26001', estado: 'EMITIDO', vigente: true, existe: false,
    fecha_emision: '2026-10-03', fecha_vencimiento: '2027-10-03'
  };
  assert.equal(isCompatibleCardResponse(response, 'EM26001'), false);
});

test('acepta fechas nulas cuando el contrato las permite', () => {
  const response = {
    codigo: 'EM26001',
    estado: 'EMITIDO',
    vigente: false,
    fecha_emision: null,
    fecha_vencimiento: null
  };
  assert.equal(isCompatibleCardResponse(response, 'EM26001'), true);
});

test('rechaza código distinto, estado desconocido, datos requeridos ausentes o fechas inválidas', () => {
  const valid = {
    codigo: 'EM26001',
    estado: 'EMITIDO',
    vigente: true,
    fecha_emision: '2026-10-03',
    fecha_vencimiento: '2027-10-03'
  };
  assert.equal(isCompatibleCardResponse(valid, 'ST26081'), false);
  assert.equal(isCompatibleCardResponse({ ...valid, estado: 'DESCONOCIDO' }, 'EM26001'), false);
  assert.equal(isCompatibleCardResponse({ ...valid, vigente: 'true' }, 'EM26001'), false);
  assert.equal(isCompatibleCardResponse({ ...valid, fecha_vencimiento: '2027-02-30' }, 'EM26001'), false);
  assert.equal(isCompatibleCardResponse({ ...valid, fecha_vencimiento: undefined }, 'EM26001'), false);
  assert.equal(isCompatibleCardResponse(null, 'EM26001'), false);
});
