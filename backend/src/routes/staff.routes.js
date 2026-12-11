import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireLibrarianOperator, requireLocalAccount } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { query } from '../config/db.js';
import { registerLoan } from '../services/loan.service.js';
import { registerReturn } from '../services/return.service.js';

export const staffRouter = Router();

staffRouter.get('/consultas', requireAuth, requireLibrarianOperator, requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = z.object({ q:z.string().trim().max(120).default('') }).safeParse(req.query);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'El filtro de búsqueda no es válido.');
  const term = `%${parsed.data.q}%`;
  const filtering = parsed.data.q.length > 0;
  const [users, materials, copies, loans] = await Promise.all([
    query(`SELECT institutional_id,full_name,user_type
             FROM users
            WHERE status='ACTIVE' AND user_type IN ('ESTUDIANTE','DOCENTE')
              ${filtering ? 'AND (institutional_id LIKE ? OR full_name LIKE ?)' : ''}
            ORDER BY full_name LIMIT 100`, filtering ? [term,term] : []),
    query(`SELECT m.material_id,m.material_code,m.title,
                  COALESCE(SUM(c.copy_status='AVAILABLE'),0) available_copies
             FROM bibliographic_materials m LEFT JOIN copies c ON c.material_id=m.material_id
            WHERE m.status='ACTIVE' ${filtering ? 'AND (m.material_code LIKE ? OR m.title LIKE ? OR m.subject_area LIKE ?)' : ''}
            GROUP BY m.material_id,m.material_code,m.title ORDER BY m.title LIMIT 100`, filtering ? [term,term,term] : []),
    query(`SELECT c.copy_code,c.copy_status,m.material_id,m.material_code,m.title
             FROM copies c JOIN bibliographic_materials m ON m.material_id=c.material_id
            WHERE c.copy_status IN ('AVAILABLE','RESERVED') AND m.status='ACTIVE'
              ${filtering ? 'AND (c.copy_code LIKE ? OR m.material_code LIKE ? OR m.title LIKE ?)' : ''}
            ORDER BY c.copy_status,m.title,c.copy_code LIMIT 100`, filtering ? [term,term,term] : []),
    query(`SELECT l.loan_code,l.due_at,(l.due_at < UTC_TIMESTAMP()) AS overdue,
                  u.institutional_id,u.full_name,c.copy_code,m.material_code,m.title
             FROM loans l JOIN users u ON u.user_id=l.user_id
             JOIN copies c ON c.copy_id=l.copy_id
             JOIN bibliographic_materials m ON m.material_id=c.material_id
            WHERE l.loan_status='ACTIVE'
              ${filtering ? 'AND (l.loan_code LIKE ? OR u.institutional_id LIKE ? OR u.full_name LIKE ? OR c.copy_code LIKE ? OR m.material_code LIKE ? OR m.title LIKE ?)' : ''}
            ORDER BY l.due_at ASC LIMIT 100`, filtering ? [term,term,term,term,term,term] : [])
  ]);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success:true, data:{ users, materials, copies, loans }, meta:{ limit:100, filtered:filtering } });
}));

staffRouter.post('/prestamos', requireAuth, requireLibrarianOperator, requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = z.object({
    institutional_id:z.string().min(3).max(30), copy_code:z.string().min(2).max(30),
    loan_type:z.enum(['INTERNAL','EXTERNAL']), due_at:z.string().datetime({ offset:true }),
  }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'Se requieren institutional_id, copy_code, loan_type y due_at ISO-8601.');
  const data = await registerLoan({
    librarian:req.user,
    institutionalId:parsed.data.institutional_id,
    copyCode:parsed.data.copy_code,
    loanType:parsed.data.loan_type,
    dueAt:parsed.data.due_at
  });
  res.status(201).json({ success:true, data });
}));

staffRouter.post('/devoluciones', requireAuth, requireLibrarianOperator, requireLocalAccount, asyncHandler(async (req,res) => {
  const parsed = z.object({ loan_code:z.string().min(3).max(30), condition_notes:z.string().max(500).optional().nullable() }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'loan_code es obligatorio; condition_notes es opcional.');
  const data = await registerReturn({
    librarian:req.user,
    loanCode:parsed.data.loan_code,
    conditionNotes:parsed.data.condition_notes
  });
  res.status(201).json({ success:true, data });
}));
