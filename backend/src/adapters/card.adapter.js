import { env } from '../config/env.js';
import { externalRequest } from './http-client.js';
import { AppError } from '../utils/errors.js';
import { isCompatibleCardResponse, isCompatibleCardVerification } from '../utils/card-contract.js';

function cardApiUrl(template, cardCode) {
  const path = template.replace('{codigo}', encodeURIComponent(cardCode));
  return `${env.CARD_API_BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function requireHttpCardApi() {
  if (env.CARD_API_MODE !== 'http') {
    throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'La consulta real de carnés del Grupo 2 no está habilitada.');
  }
  if (!env.CARD_API_TOKEN) {
    throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'Falta la credencial vigente de servicio del Grupo 2.');
  }
}

function stubFixture(cardCode) {
  let fixtures = {};
  try { fixtures = JSON.parse(env.CARD_STUB_FIXTURES_JSON || '{}'); } catch { /* env validation is reported in docs */ }
  const fixture = fixtures[cardCode];
  if (fixture) return fixture;
  // Datos sintéticos reproducibles usados únicamente en modo stub.
  const defaults = {
    'CAR-001': { estado: 'EMITIDO', daysRemaining: 30 },
    'CAR-002': { estado: 'EMITIDO', daysRemaining: 14 },
    'CAR-003': { estado: 'EMITIDO', daysRemaining: 15 },
    'CAR-004': { estado: 'EMITIDO', daysRemaining: 16 },
    'CAR-005': { estado: 'EMITIDO', daysRemaining: -1 },
    'CAR-006': { estado: 'ANULADO', daysRemaining: 30 }
  };
  return defaults[cardCode] || { estado: 'EMITIDO', daysRemaining: 30 };
}

function daysUntil(dateString) {
  // El servicio de carné normalmente devuelve DATE sin hora. Comparar esas
  // fechas con el día civil del campus evita adelantar el vencimiento 6 horas
  // por usar UTC en El Salvador. Para timestamps explícitos se conserva el
  // instante UTC recibido.
  const value = String(dateString);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const today = Object.fromEntries(parts.filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
    const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
    const [year, month, day] = value.split('-').map(Number);
    const expiryUtc = Date.UTC(year, month - 1, day);
    const checked = new Date(expiryUtc);
    if (!Number.isFinite(expiryUtc) || checked.getUTCFullYear() !== year || checked.getUTCMonth() !== month - 1 || checked.getUTCDate() !== day) return null;
    return Math.floor((expiryUtc - todayUtc) / 86400000);
  }
  const expiry = new Date(value).getTime();
  if (!Number.isFinite(expiry)) return null;
  return Math.floor((expiry - Date.now()) / 86400000);
}

export async function getCardValidity(cardCode) {
  if (!cardCode) {
    if (env.CARD_API_MODE === 'stub' && env.CARD_STUB_ALLOW_UNLINKED) {
      const issued = new Date();
      const expiry = new Date(issued);
      expiry.setUTCDate(expiry.getUTCDate() + 30);
      return {
        codigo: null,
        estado: 'EMITIDO',
        fecha_emision: issued.toISOString().slice(0, 10),
        fecha_vencimiento: expiry.toISOString().slice(0, 10),
        vigente: true,
        daysRemaining: 30,
        simulated: true
      };
    }
    throw new AppError(422, 'CARD_CODE_NOT_REGISTERED', 'El usuario no tiene un código de carné asociado.');
  }
  let data;
  if (env.CARD_API_MODE === 'stub') {
    if (process.env.CARD_STUB_FAILURE === '1') throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', 'Stub de vigencia de carné configurado para simular indisponibilidad.');
    const stub = stubFixture(cardCode);
    const expiry = new Date();
    expiry.setUTCDate(expiry.getUTCDate() + Number(stub.daysRemaining ?? 30));
    data = {
      codigo: cardCode,
      estado: stub.estado || 'EMITIDO',
      fecha_emision: new Date().toISOString().slice(0,10),
      fecha_vencimiento: expiry.toISOString().slice(0,10),
      vigente: (stub.estado || 'EMITIDO') === 'EMITIDO' && Number(stub.daysRemaining ?? 30) >= 0
    };
  } else {
    requireHttpCardApi();
    try {
      data = await externalRequest({
        interfaceId: 'API de vigencia de carné Grupo 2 (integración adicional propuesta)', method: 'GET',
        url: cardApiUrl(env.CARD_API_PATH_TEMPLATE, cardCode), token: env.CARD_API_TOKEN,
        caPath: env.CARD_CA_CERT_PATH || ''
      });
    } catch (err) {
      if (err.detail?.upstream_status === 404) throw new AppError(422, 'CARD_NOT_FOUND', 'El Grupo 2 no encontró el código de carné indicado.');
      throw err;
    }
  }
  if (!isCompatibleCardResponse(data, cardCode)) {
    throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'La API de carné devolvió un formato incompleto o incompatible con el contrato del Grupo 2.');
  }
  const remaining = data.fecha_vencimiento === null ? null : daysUntil(data.fecha_vencimiento);
  return { ...data, daysRemaining: remaining, vigente: data.vigente && data.estado === 'EMITIDO' && remaining !== null && remaining >= 0 };
}

export async function verifyCardOwnership(cardCode) {
  if (!cardCode) throw new AppError(400, 'INVALID_REQUEST', 'Debe indicar el código de carné.');
  requireHttpCardApi();
  let data;
  try {
    data = await externalRequest({
      interfaceId: 'API de verificación de carné Grupo 2', method: 'GET',
      url: cardApiUrl(env.CARD_API_VERIFY_PATH_TEMPLATE, cardCode), token: env.CARD_API_TOKEN,
      caPath: env.CARD_CA_CERT_PATH || ''
    });
  } catch (err) {
    if (err.detail?.upstream_status === 404) throw new AppError(422, 'CARD_NOT_FOUND', 'El Grupo 2 no encontró el código de carné indicado.');
    throw err;
  }
  if (!isCompatibleCardVerification(data, cardCode)) {
    throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'La API de verificación de carnés devolvió una respuesta incompleta o incompatible.');
  }
  return data;
}
