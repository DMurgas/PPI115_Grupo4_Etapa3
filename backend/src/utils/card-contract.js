export function isIsoDateOrNull(value) {
  if (value === null) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return Number.isFinite(date.getTime())
    && date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function isCompatibleCardResponse(data, expectedCode) {
  const validStates = ['EMITIDO', 'ANULADO', 'SUSTITUIDO'];
  return Boolean(
    data
    && typeof data === 'object'
    && !Array.isArray(data)
    && data.codigo === expectedCode
    && (!Object.hasOwn(data, 'existe') || data.existe === true)
    && validStates.includes(data.estado)
    && typeof data.vigente === 'boolean'
    && Object.hasOwn(data, 'fecha_emision')
    && Object.hasOwn(data, 'fecha_vencimiento')
    && isIsoDateOrNull(data.fecha_emision)
    && isIsoDateOrNull(data.fecha_vencimiento)
  );
}

export function isCompatibleCardVerification(data, expectedCode) {
  const validStates = ['EMITIDO', 'ANULADO', 'SUSTITUIDO'];
  const holder = data?.titular;
  return Boolean(
    data
    && typeof data === 'object'
    && !Array.isArray(data)
    && data.codigo === expectedCode
    && validStates.includes(data.estado)
    && typeof data.vigente === 'boolean'
    && holder
    && typeof holder === 'object'
    && typeof holder.identificador === 'string'
    && holder.identificador.trim().length > 0
    && ['ESTUDIANTE', 'DOCENTE'].includes(holder.tipo)
    && typeof holder.estado === 'string'
  );
}
