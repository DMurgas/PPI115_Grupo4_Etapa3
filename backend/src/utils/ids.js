import crypto from 'node:crypto';
export const code = prefix => `${prefix}-${crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
export const idempotency = prefix => `${prefix}:${crypto.randomUUID()}`;
