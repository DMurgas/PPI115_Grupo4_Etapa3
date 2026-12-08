import crypto from 'node:crypto';
import { AppError } from '../utils/errors.js';
export function requestContext(req, res, next) {
  req.id = req.headers['x-request-id']?.toString().slice(0,80) || crypto.randomUUID();
  res.setHeader('x-request-id', req.id);
  res.setHeader('x-node-id', process.env.NODE_ID || 'node-local');
  next();
}
export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse({ body: req.body, query: req.query, params: req.params });
    if (!parsed.success) return next(new AppError(400, 'INVALID_REQUEST', 'La solicitud contiene datos inválidos.', parsed.error.flatten()));
    req.validated = parsed.data;
    next();
  };
}
