import { Router } from 'express';
import { z } from 'zod';
import { requireServiceToken } from '../middleware/service-auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { pendingLibraryFines } from '../services/fines.service.js';

export const integrationRouter = Router();

// Compatibilidad con contrato solicitado por Grupo 2: GET /api/v1/multas?identificador=...
integrationRouter.get('/multas', requireServiceToken, asyncHandler(async (req,res) => {
  const parsed = z.string().min(3).max(30).safeParse(String(req.query.identificador || ''));
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'identificador es obligatorio.');
  const result = await pendingLibraryFines(parsed.data);
  if (!result.exists) throw new AppError(404, 'STUDENT_NOT_FOUND', 'No se encontró el identificador institucional consultado.');
  // Contrato acordado/propuesto con Grupo 2: mantener exactamente los dos campos requeridos.
  res.json({ solvente: result.solvente, multas: result.multas });
}));

// Ruta POST incluida como propuesta de Etapa 2 para INT-08; ambas rutas llaman al mismo servicio.
integrationRouter.post('/integraciones/multas/consulta', requireServiceToken, asyncHandler(async (req,res) => {
  const parsed = z.object({ identificador:z.string().min(3).max(30) }).safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'INVALID_REQUEST', 'identificador es obligatorio.');
  const result = await pendingLibraryFines(parsed.data.identificador);
  res.json({ success:true, data:{
    institutional_id:parsed.data.identificador, exists:result.exists,
    has_pending_fines:result.multas.length>0,
    fines:result.multas_detalle.map(f=>({ fine_id:f.identificador, amount:f.monto, days_late:f.dias_retraso, status:f.estado }))
  }});
}));
