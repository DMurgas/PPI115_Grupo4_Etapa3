import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { validate } from '../middleware/request.js';
import { asyncHandler } from '../utils/errors.js';
import { searchCatalog, getCatalogMaterial } from '../services/catalog.service.js';

export const catalogRouter = Router();
const searchSchema = z.object({ query:z.object({ q:z.string().max(120).optional().default(''), page:z.coerce.number().int().min(1).max(10000).optional().default(1), limit:z.coerce.number().int().min(1).max(50).optional().default(20) }), body:z.any(), params:z.any() });

catalogRouter.get('/', requireAuth, requireRoles('ESTUDIANTE','DOCENTE','BIBLIOTECARIO','DIRECTOR_BIBLIOTECA'), validate(searchSchema), asyncHandler(async (req,res) => {
  const data = await searchCatalog(req.validated.query);
  res.json({ success:true, data:data.items, meta:{ page:data.page, limit:data.limit, total:data.total, pages:data.pages } });
}));

catalogRouter.get('/:materialId', requireAuth, requireRoles('ESTUDIANTE','DOCENTE','BIBLIOTECARIO','DIRECTOR_BIBLIOTECA'), asyncHandler(async (req,res) => {
  const data = await getCatalogMaterial(req.params.materialId);
  res.json({ success:true, data });
}));
