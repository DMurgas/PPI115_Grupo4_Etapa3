import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireLocalAccount, requireRoles } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { createOnlineReservation, createInPersonReservation, listMyReservations } from '../services/reservation.service.js';

export const reservationRouter = Router();
const materialSchema = z.object({ material_id:z.coerce.number().int().positive() });

reservationRouter.post('/', requireAuth, requireRoles('ESTUDIANTE','DOCENTE'), requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = materialSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'material_id es obligatorio y debe ser numérico.');
  const result = await createOnlineReservation({ user:req.user, materialId:parsed.data.material_id });
  res.status(201).json({ success:true, data:result });
}));

reservationRouter.post('/presencial', requireAuth, requireRoles('BIBLIOTECARIO'), requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = z.object({ institutional_id:z.string().min(3).max(30), material_id:z.coerce.number().int().positive() }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'institutional_id y material_id son obligatorios.');
  const result = await createInPersonReservation({ creator:req.user, institutionalId:parsed.data.institutional_id, materialId:parsed.data.material_id });
  res.status(201).json({ success:true, data:result });
}));

reservationRouter.get('/mias', requireAuth, requireRoles('ESTUDIANTE','DOCENTE'), requireLocalAccount, asyncHandler(async (req,res) => {
  const data = await listMyReservations(req.user);
  res.json({ success:true, data });
}));
