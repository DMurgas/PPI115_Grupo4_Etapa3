import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { verifyCardOwnership } from '../adapters/card.adapter.js';
import { requireAuth, requireBorrowerRole, requireLocalAccount } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { audit } from '../services/audit.service.js';

export const cardRouter = Router();

cardRouter.post('/vincular', requireAuth, requireBorrowerRole, requireLocalAccount, asyncHandler(async (req, res) => {
  const parsed = z.object({
    card_code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}\d{5}$/)
  }).safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'INVALID_REQUEST', 'Ingrese un código de carné con el formato institucional.');
  }

  const verification = await verifyCardOwnership(parsed.data.card_code);
  const ownInstitutionalId = String(req.user.institutional_id || '').trim().toUpperCase();
  const holderInstitutionalId = String(verification.titular.identificador).trim().toUpperCase();
  if (!ownInstitutionalId || holderInstitutionalId !== ownInstitutionalId) {
    throw new AppError(403, 'CARD_OWNER_MISMATCH', 'El carné no corresponde a la identidad institucional autenticada.');
  }
  if (verification.titular.tipo !== req.user.user_type) {
    throw new AppError(403, 'CARD_TYPE_MISMATCH', 'El tipo de titular del carné no coincide con el perfil de Biblioteca.');
  }
  if (verification.titular.estado !== 'ACTIVO') {
    throw new AppError(422, 'CARD_HOLDER_INACTIVE', 'El titular del carné no está activo en el sistema institucional.');
  }

  const existing = await query(
    'SELECT user_id FROM users WHERE card_code = ? AND user_id <> ? LIMIT 1',
    [parsed.data.card_code, req.user.user_id]
  );
  if (existing.length) {
    throw new AppError(409, 'CARD_ALREADY_LINKED', 'Ese carné ya está vinculado a otro perfil de Biblioteca.');
  }
  await query(
    `UPDATE users SET card_code = ?, updated_at = UTC_TIMESTAMP()
      WHERE user_id = ? AND status = 'ACTIVE'`,
    [parsed.data.card_code, req.user.user_id]
  );
  await audit({
    actorId: req.user.user_id,
    entity: 'users',
    entityId: req.user.user_id,
    action: 'UPDATE',
    summary: 'Vinculación de carné validada con el servicio institucional.'
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: {
    card_code_associated: true,
    card_status: verification.estado,
    card_valid: verification.vigente,
    expiration_date: verification.fecha_vencimiento
  }});
}));
