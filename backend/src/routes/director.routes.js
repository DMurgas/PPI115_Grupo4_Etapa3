import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { requireAuth, requireDirectorViewer } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../utils/errors.js';

export const directorRouter = Router();
directorRouter.use(requireAuth, requireDirectorViewer);

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(10).max(100).default(25),
  q: z.string().trim().max(120).default('')
});
const statusSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(10).max(100).default(25),
  estado: z.string().trim().max(20).optional()
});

function parsed(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(400, 'INVALID_REQUEST', 'Los filtros o la paginación no son válidos.');
  return result.data;
}

async function pageResult({ rowsSql, countSql, params, page, limit }) {
  const offset = (page - 1) * limit;
  const [rows, counts] = await Promise.all([
    query(rowsSql, [...params, limit, offset]),
    query(countSql, params)
  ]);
  const total = Number(counts[0]?.total || 0);
  return { items: rows, page, limit, total, pages: Math.ceil(total / limit) };
}

directorRouter.get('/resumen', asyncHandler(async (_req, res) => {
  const [metrics, copiesByStatus, activeLoans, activeReservations, recentReturns, pendingFines, notificationIssues] = await Promise.all([
    query(`SELECT
      (SELECT COUNT(*) FROM users WHERE status='ACTIVE') AS active_users,
      (SELECT COUNT(*) FROM loans WHERE loan_status='ACTIVE') AS active_loans,
      (SELECT COUNT(*) FROM loans WHERE loan_status='ACTIVE' AND due_at < UTC_TIMESTAMP()) AS overdue_loans,
      (SELECT COUNT(*) FROM reservations WHERE reservation_status='ACTIVE') AS active_reservations,
      (SELECT COUNT(*) FROM copies WHERE copy_status='AVAILABLE') AS available_copies,
      (SELECT COUNT(*) FROM copies WHERE copy_status='ON_LOAN') AS copies_on_loan,
      (SELECT COUNT(*) FROM copies WHERE copy_status='RESERVED') AS copies_reserved,
      (SELECT COUNT(*) FROM copies WHERE copy_status='MAINTENANCE') AS copies_in_maintenance,
      (SELECT COUNT(*) FROM copies WHERE copy_status='WITHDRAWN') AS copies_withdrawn,
      (SELECT COUNT(*) FROM library_fines WHERE fine_status='PENDING') AS pending_fines`),
    query(`SELECT copy_status, COUNT(*) AS total FROM copies GROUP BY copy_status ORDER BY copy_status`),
    query(`SELECT l.loan_code,l.loan_type,l.loan_status,l.loaned_at,l.due_at,
                  u.institutional_id borrower_id,u.full_name borrower_name,
                  c.copy_code,m.material_code,m.title
             FROM loans l JOIN users u ON u.user_id=l.user_id
             JOIN copies c ON c.copy_id=l.copy_id
             JOIN bibliographic_materials m ON m.material_id=c.material_id
            WHERE l.loan_status='ACTIVE' ORDER BY l.due_at ASC LIMIT 8`),
    query(`SELECT r.reservation_code,r.reservation_channel,r.reserved_at,
                  u.institutional_id borrower_id,u.full_name borrower_name,
                  m.material_code,m.title,c.copy_code
             FROM reservations r JOIN users u ON u.user_id=r.user_id
             JOIN bibliographic_materials m ON m.material_id=r.material_id
             LEFT JOIN copies c ON c.copy_id=r.copy_id
            WHERE r.reservation_status='ACTIVE' ORDER BY r.reserved_at ASC LIMIT 8`),
    query(`SELECT r.returned_at,l.loan_code,u.institutional_id borrower_id,u.full_name borrower_name,
                  c.copy_code,m.title,staff.full_name received_by,r.condition_notes
             FROM returns r JOIN loans l ON l.loan_id=r.loan_id
             JOIN users u ON u.user_id=l.user_id
             JOIN users staff ON staff.user_id=r.received_by
             JOIN copies c ON c.copy_id=l.copy_id
             JOIN bibliographic_materials m ON m.material_id=c.material_id
            ORDER BY r.returned_at DESC LIMIT 8`),
    query(`SELECT f.colecturia_fine_id,f.institutional_id,u.full_name,f.amount,f.days_late,
                  f.fine_status,f.source_system,f.received_at,l.loan_code
             FROM library_fines f JOIN users u ON u.user_id=f.user_id
             LEFT JOIN loans l ON l.loan_id=f.loan_id
            WHERE f.fine_status='PENDING' ORDER BY f.received_at DESC LIMIT 8`),
    query(`SELECT n.notification_type,n.delivery_status,n.error_code,n.requested_at,u.institutional_id,u.full_name
             FROM notification_events n JOIN users u ON u.user_id=n.user_id
            WHERE n.delivery_status IN ('PENDING','FAILED') ORDER BY n.requested_at DESC LIMIT 8`)
  ]);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: {
    metricas: metrics[0], copias_por_estado: copiesByStatus,
    prestamos_activos: activeLoans, reservas_activas: activeReservations,
    devoluciones_recientes: recentReturns, multas_pendientes: pendingFines,
    notificaciones_pendientes_o_fallidas: notificationIssues
  }});
}));

directorRouter.get('/usuarios', asyncHandler(async (req, res) => {
  const { page, limit, q } = parsed(pageSchema, req.query);
  const where = q ? 'WHERE institutional_id LIKE ? OR full_name LIKE ?' : '';
  const params = q ? [`%${q}%`, `%${q}%`] : [];
  const result = await pageResult({
    rowsSql: `SELECT institutional_id,full_name,user_type,status,created_at
                FROM users ${where} ORDER BY full_name LIMIT ? OFFSET ?`,
    countSql: `SELECT COUNT(*) total FROM users ${where}`,
    params, page, limit
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, pages: result.pages } });
}));

directorRouter.get('/prestamos', asyncHandler(async (req, res) => {
  const { page, limit, estado = 'ACTIVE' } = parsed(statusSchema, req.query);
  if (!['ACTIVE','RETURNED','CANCELLED','ALL'].includes(estado)) throw new AppError(400, 'INVALID_REQUEST', 'El estado de préstamo no es válido.');
  const where = estado === 'ALL' ? '' : 'WHERE l.loan_status = ?';
  const params = estado === 'ALL' ? [] : [estado];
  const result = await pageResult({
    rowsSql: `SELECT l.loan_code,l.loan_type,l.loan_status,l.loaned_at,l.due_at,l.returned_at,
                    (l.loan_status='ACTIVE' AND l.due_at < UTC_TIMESTAMP()) AS vencido,
                    borrower.institutional_id borrower_id,borrower.full_name borrower_name,
                    staff.full_name registered_by,c.copy_code,m.material_code,m.title
               FROM loans l JOIN users borrower ON borrower.user_id=l.user_id
               JOIN users staff ON staff.user_id=l.registered_by
               JOIN copies c ON c.copy_id=l.copy_id
               JOIN bibliographic_materials m ON m.material_id=c.material_id
              ${where} ORDER BY (l.loan_status='ACTIVE' AND l.due_at < UTC_TIMESTAMP()) DESC,l.loaned_at DESC LIMIT ? OFFSET ?`,
    countSql: `SELECT COUNT(*) total FROM loans l ${where}`,
    params, page, limit
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, pages: result.pages } });
}));

directorRouter.get('/reservas', asyncHandler(async (req, res) => {
  const { page, limit, estado = 'ACTIVE' } = parsed(statusSchema, req.query);
  if (!['ACTIVE','FULFILLED','CANCELLED','EXPIRED','ALL'].includes(estado)) throw new AppError(400, 'INVALID_REQUEST', 'El estado de reserva no es válido.');
  const where = estado === 'ALL' ? '' : 'WHERE r.reservation_status = ?';
  const params = estado === 'ALL' ? [] : [estado];
  const result = await pageResult({
    rowsSql: `SELECT r.reservation_code,r.reservation_status,r.reservation_channel,r.reserved_at,r.cancelled_at,r.fulfilled_at,
                    u.institutional_id borrower_id,u.full_name borrower_name,m.material_code,m.title,c.copy_code,
                    creator.full_name created_by
               FROM reservations r JOIN users u ON u.user_id=r.user_id
               JOIN bibliographic_materials m ON m.material_id=r.material_id
               LEFT JOIN copies c ON c.copy_id=r.copy_id
               LEFT JOIN users creator ON creator.user_id=r.created_by
              ${where} ORDER BY r.reserved_at DESC LIMIT ? OFFSET ?`,
    countSql: `SELECT COUNT(*) total FROM reservations r ${where}`,
    params, page, limit
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, pages: result.pages } });
}));

directorRouter.get('/inventario', asyncHandler(async (req, res) => {
  const { page, limit, q } = parsed(pageSchema, req.query);
  const where = q ? `WHERE m.status='ACTIVE' AND (m.title LIKE ? OR m.material_code LIKE ? OR m.subject_area LIKE ?)` : `WHERE m.status='ACTIVE'`;
  const params = q ? [`%${q}%`,`%${q}%`,`%${q}%`] : [];
  const result = await pageResult({
    rowsSql: `SELECT m.material_code,m.title,m.description,m.subject_area,p.publisher_name,
                    COUNT(c.copy_id) total_copias,
                    COALESCE(SUM(c.copy_status='AVAILABLE'),0) disponibles,
                    COALESCE(SUM(c.copy_status='RESERVED'),0) reservadas,
                    COALESCE(SUM(c.copy_status='ON_LOAN'),0) prestadas,
                    COALESCE(SUM(c.copy_status='MAINTENANCE'),0) mantenimiento,
                    COALESCE(SUM(c.copy_status='WITHDRAWN'),0) retiradas
               FROM bibliographic_materials m LEFT JOIN publishers p ON p.publisher_id=m.publisher_id
               LEFT JOIN copies c ON c.material_id=m.material_id
              ${where} GROUP BY m.material_id,m.material_code,m.title,m.description,m.subject_area,p.publisher_name ORDER BY m.title LIMIT ? OFFSET ?`,
    countSql: `SELECT COUNT(*) total FROM bibliographic_materials m ${where}`,
    params, page, limit
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, pages: result.pages } });
}));

directorRouter.get('/devoluciones', asyncHandler(async (req, res) => {
  const { page, limit } = parsed(pageSchema, req.query);
  const result = await pageResult({
    rowsSql: `SELECT r.returned_at,r.condition_notes,l.loan_code,u.institutional_id borrower_id,u.full_name borrower_name,
                    c.copy_code,m.material_code,m.title,staff.full_name received_by
               FROM returns r JOIN loans l ON l.loan_id=r.loan_id
               JOIN users u ON u.user_id=l.user_id JOIN users staff ON staff.user_id=r.received_by
               JOIN copies c ON c.copy_id=l.copy_id JOIN bibliographic_materials m ON m.material_id=c.material_id
              ORDER BY r.returned_at DESC LIMIT ? OFFSET ?`,
    countSql: 'SELECT COUNT(*) total FROM returns',
    params: [], page, limit
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, pages: result.pages } });
}));

directorRouter.get('/multas', asyncHandler(async (req, res) => {
  const { page, limit, estado = 'PENDING' } = parsed(statusSchema, req.query);
  if (!['PENDING','PAID','CANCELLED','ALL'].includes(estado)) throw new AppError(400, 'INVALID_REQUEST', 'El estado de multa no es válido.');
  const where = estado === 'ALL' ? '' : 'WHERE f.fine_status = ?';
  const params = estado === 'ALL' ? [] : [estado];
  const result = await pageResult({
    rowsSql: `SELECT f.colecturia_fine_id,f.institutional_id,u.full_name,f.amount,f.days_late,
                    f.fine_status,f.source_system,f.received_at,f.status_updated_at,l.loan_code
               FROM library_fines f JOIN users u ON u.user_id=f.user_id
               LEFT JOIN loans l ON l.loan_id=f.loan_id
              ${where} ORDER BY f.received_at DESC LIMIT ? OFFSET ?`,
    countSql: `SELECT COUNT(*) total FROM library_fines f ${where}`,
    params, page, limit
  });
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: result.items, meta: { page: result.page, limit: result.limit, total: result.total, pages: result.pages } });
}));
