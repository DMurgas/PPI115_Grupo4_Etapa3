export class AppError extends Error {
  constructor(status, errorCode, message, detail = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.errorCode = errorCode;
    this.detail = detail;
  }
}

export const fail = (status, code, message, detail = null) => {
  throw new AppError(status, code, message, detail);
};

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const malformedJson = err instanceof SyntaxError && Object.prototype.hasOwnProperty.call(err, 'body');
  const corsRejected = String(err.message || '').includes('Origen CORS no permitido');
  const status = malformedJson ? 400 : corsRejected ? 403 : (Number.isInteger(err.status) ? err.status : 500);
  const errorCode = err.errorCode || (malformedJson ? 'INVALID_JSON' : corsRejected ? 'ORIGIN_NOT_ALLOWED' : (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'));
  if (status >= 500) console.error(JSON.stringify({ level: 'error', requestId: req.id, node: process.env.NODE_ID, errorCode, message: err.message }));
  res.status(status).json({
    error_code: errorCode,
    mensaje: status === 500 ? 'Ocurrió un error interno controlado.' : (malformedJson ? 'El cuerpo JSON no tiene un formato válido.' : corsRejected ? 'El origen no está autorizado.' : (err.message || 'La solicitud no pudo procesarse.')),
    detalle: status >= 500 || malformedJson || corsRejected ? null : (err.detail ?? null)
  });
}
