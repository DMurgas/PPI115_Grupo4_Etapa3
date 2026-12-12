import axios from 'axios';
import fs from 'node:fs';
import https from 'node:https';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function clientFor(caPath = '') {
  const httpsAgent = new https.Agent({
    keepAlive: true,
    rejectUnauthorized: true,
    ...(caPath ? { ca: fs.readFileSync(caPath) } : {})
  });
  return axios.create({
    timeout: env.HTTP_TIMEOUT_MS,
    maxRedirects: 0,
    httpsAgent,
    headers: { Accept: 'application/json' }
  });
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function retryable(err) {
  const status = err.response?.status;
  // 4xx, incluidos 401/403/404, nunca se reintentan.
  if (status && status >= 400 && status < 500) return false;
  return !status || status >= 500 || ['ECONNABORTED','ETIMEDOUT','ECONNRESET','ECONNREFUSED','EHOSTUNREACH','ENETUNREACH','EAI_AGAIN'].includes(err.code);
}

export async function externalRequest({ interfaceId, method, url, token, apiKey, data, params, caPath, correlationId }) {
  if (!url) throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', `${interfaceId} no tiene URL configurada.`);
  let client;
  try { client = clientFor(caPath); }
  catch { throw new AppError(503, 'UPSTREAM_TLS_CONFIGURATION_ERROR', `${interfaceId} no pudo cargar la CA TLS configurada.`); }
  const upperMethod = String(method || 'GET').toUpperCase();
  // GET es idempotente. POST solo se reintenta cuando la configuración lo
  // habilita y la contraparte confirma deduplicación por Idempotency-Key.
  const canRetry = upperMethod === 'GET' || (Boolean(correlationId) && env.HTTP_RETRY_POST_WITH_IDEMPOTENCY);
  const maxRetries = canRetry ? env.HTTP_RETRY_ATTEMPTS : 0;
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.request({
        method: upperMethod, url, data, params,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(apiKey ? { 'X-API-Key': apiKey } : {}),
          ...(correlationId ? { 'Idempotency-Key': correlationId, 'X-Correlation-ID': correlationId } : {})
        }
      });
      return response.data;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && retryable(err)) {
        await sleep(150 * (attempt + 1));
        continue;
      }
      break;
    }
  }
  const status = lastError?.response?.status;
  if (status === 401 || status === 403) throw new AppError(502, 'UPSTREAM_AUTHENTICATION_FAILED', `${interfaceId} rechazó las credenciales de Biblioteca.`);
  if (status >= 400 && status < 500) throw new AppError(502, 'UPSTREAM_REJECTED_REQUEST', `${interfaceId} rechazó la operación.`, { upstream_status: status });
  if (lastError?.code === 'ECONNABORTED' || lastError?.code === 'ETIMEDOUT') throw new AppError(503, 'UPSTREAM_TIMEOUT', `${interfaceId} agotó el tiempo de espera.`);
  if (!status || status >= 500) throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', `${interfaceId} no está disponible.`);
  throw new AppError(502, 'UPSTREAM_INVALID_RESPONSE', `${interfaceId} devolvió una respuesta no válida.`);
}
