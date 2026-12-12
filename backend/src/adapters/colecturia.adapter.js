import { env } from '../config/env.js';
import { externalRequest } from './http-client.js';
import { AppError } from '../utils/errors.js';

export async function checkStudentSolvency(institutionalId) {
  if (env.COLECTURIA_MODE === 'stub') {
    if (process.env.COLECTURIA_STUB_FAILURE === '1') throw new AppError(503, 'SOLVENCY_UNAVAILABLE', 'No fue posible confirmar la solvencia en Colecturía.');
    return { solvente: institutionalId !== 'EST-002', rubros: institutionalId === 'EST-002' ? ['MULTA_BIBLIOTECA'] : [] };
  }
  if (!env.COLECTURIA_API_KEY) throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'Falta la API key privada de Colecturía.');
  if (!env.COLECTURIA_SOLVENCY_PATH) throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'INT-02 requiere que Grupo 5 confirme la ruta de solvencia.');
  const path = env.COLECTURIA_SOLVENCY_PATH.replace('{identificador}', encodeURIComponent(institutionalId));
  const data = await externalRequest({
    interfaceId: 'INT-02 Colecturía', method: 'GET',
    url: `${env.COLECTURIA_BASE_URL}${path}`, apiKey: env.COLECTURIA_API_KEY, caPath: env.COLECTURIA_CA_CERT_PATH
  });
  if (typeof data.solvente !== 'boolean') throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'Colecturía no devolvió el indicador de solvencia.');
  return data;
}

export async function registerLateFine({ institutionalId, userType, daysLate, loanCode, correlationId }) {
  if (env.COLECTURIA_MODE === 'stub') {
    if (process.env.COLECTURIA_STUB_FAILURE === '1') throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', 'Stub de Colecturía configurado para simular indisponibilidad.');
    return {
      fine_id: `COL-STUB-${loanCode}`,
      monto: Number((daysLate * 2.5).toFixed(2)),
      estado: 'PENDING',
      concepto: `Retraso en devolución (${daysLate} día(s))`
    };
  }
  if (!env.COLECTURIA_API_KEY) throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'Falta la API key privada de Colecturía.');
  if (!env.COLECTURIA_FINE_PATH) throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'INT-03 requiere que Grupo 5 confirme la ruta de registro de multas.');
  const data = await externalRequest({
    interfaceId: 'INT-03 Colecturía', method: 'POST',
    url: `${env.COLECTURIA_BASE_URL}${env.COLECTURIA_FINE_PATH}`,
    apiKey: env.COLECTURIA_API_KEY,
    caPath: env.COLECTURIA_CA_CERT_PATH,
    correlationId,
    data: { identificador: institutionalId, calidad: userType, dias_retraso: daysLate, referencia_prestamo: loanCode }
  });
  if (!data || !data.fine_id || !Number.isFinite(Number(data.monto))) {
    throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'Colecturía no devolvió confirmación, identificador y monto de la multa.');
  }
  return data;
}
