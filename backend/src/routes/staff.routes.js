import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireLibrarianOperator, requireLocalAccount } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { registerLoan } from '../services/loan.service.js';
import { registerReturn } from '../services/return.service.js';

export const staffRouter = Router();

staffRouter.post('/prestamos', requireAuth, requireLibrarianOperator, requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = z.object({
    institutional_id:z.string().min(3).max(30), copy_code:z.string().min(2).max(30),
    loan_type:z.enum(['INTERNAL','EXTERNAL']), due_at:z.string().datetime({ offset:true }),
  }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'Se requieren institutional_id, copy_code, loan_type y due_at ISO-8601.');
  const data = await registerLoan({ librarian:req.user, ...parsed.data });
  res.status(201).json({ success:true, data });
}));

staffRouter.post('/devoluciones', requireAuth, requireLibrarianOperator, requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = z.object({ loan_code:z.string().min(3).max(30), condition_notes:z.string().max(500).optional().nullable() }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'loan_code es obligatorio; condition_notes es opcional.');
  const data = await registerReturn({ librarian:req.user, ...parsed.data });
  res.status(201).json({ success:true, data });
}));
