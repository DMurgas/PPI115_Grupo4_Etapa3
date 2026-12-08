import { withTransaction, query } from '../config/db.js';
import { AppError } from '../utils/errors.js';
import { idempotency } from '../utils/ids.js';
import { registerLateFine } from '../adapters/colecturia.adapter.js';
import { recordIntegration, audit } from './audit.service.js';

function daysLate(dueAt, returnedAt) {
  const due = new Date(dueAt);
  const returned = new Date(returnedAt);
  const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const returnDay = Date.UTC(returned.getUTCFullYear(), returned.getUTCMonth(), returned.getUTCDate());
  return Math.max(0, Math.floor((returnDay - dueDay) / 86400000));
}

export async function registerReturn({ librarian, loanCode, conditionNotes = null }) {
  if (!librarian.roles.includes('BIBLIOTECARIO')) throw new AppError(403, 'INSUFFICIENT_ROLE', 'Solo un bibliotecario puede registrar devoluciones.');
  const returnedAt = new Date();
  const result = await withTransaction(async conn => {
    const [loans] = await conn.execute(
      `SELECT l.loan_id, l.loan_code, l.loan_status, l.due_at, l.user_id, l.copy_id,
              u.institutional_id, u.user_type, c.copy_code
         FROM loans l JOIN users u ON u.user_id=l.user_id JOIN copies c ON c.copy_id=l.copy_id
        WHERE l.loan_code=? FOR UPDATE`, [loanCode]
    );
    if (!loans.length) throw new AppError(404, 'LOAN_NOT_FOUND', 'No existe el préstamo indicado.');
    const loan = loans[0];
    if (loan.loan_status !== 'ACTIVE') throw new AppError(409, 'RETURN_ALREADY_REGISTERED', 'El préstamo ya fue devuelto o no está activo.');
    const lateDays = daysLate(loan.due_at, returnedAt);
    await conn.execute(
      `INSERT INTO returns (loan_id, received_by, returned_at, condition_notes) VALUES (?, ?, ?, ?)`,
      [loan.loan_id, librarian.user_id, returnedAt.toISOString().slice(0,19).replace('T',' '), conditionNotes]
    );
    const [updated] = await conn.execute(
      `UPDATE loans SET loan_status='RETURNED', active_copy_id=NULL, returned_at=? WHERE loan_id=? AND loan_status='ACTIVE'`,
      [returnedAt.toISOString().slice(0,19).replace('T',' '), loan.loan_id]
    );
    if (updated.affectedRows !== 1) throw new AppError(409, 'RESOURCE_CONFLICT', 'El préstamo cambió durante la devolución.');
    await conn.execute(`UPDATE copies SET copy_status='AVAILABLE' WHERE copy_id=? AND copy_status='ON_LOAN'`, [loan.copy_id]);
    const [returnRows] = await conn.execute('SELECT return_id FROM returns WHERE loan_id=?', [loan.loan_id]);
    return {
      return_id:returnRows[0].return_id, loan_id:loan.loan_id, loan_code:loan.loan_code,
      institutional_id:loan.institutional_id, user_type:loan.user_type, late_days:lateDays(loan.due_at, returnedAt),
      returned_at:returnedAt.toISOString(), copy_code:loan.copy_code
    };
  });

  let fine = { status:'NOT_APPLICABLE' };
  if (result.late_days > 0) {
    const correlationId = idempotency(`INT03:${result.loan_code}`);
    try {
      const remote = await registerLateFine({
        institutionalId:result.institutional_id, userType:result.user_type,
        daysLate:result.late_days, loanCode:result.loan_code, correlationId
      });
      const fineStatus = ['PENDING','PAID','CANCELLED'].includes(String(remote.estado).toUpperCase()) ? String(remote.estado).toUpperCase() : 'PENDING';
      await query(
        `INSERT INTO library_fines (colecturia_fine_id,institutional_id,user_id,loan_id,amount,days_late,fine_status,source_system)
         SELECT ?, ?, u.user_id, ?, ?, ?, ?, 'COLECTURIA' FROM users u WHERE u.institutional_id=?
         ON DUPLICATE KEY UPDATE amount=VALUES(amount), fine_status=VALUES(fine_status), status_updated_at=UTC_TIMESTAMP()`,
        [String(remote.fine_id), result.institutional_id, result.loan_id, Number(remote.monto), result.late_days, fineStatus, result.institutional_id]
      );
      await recordIntegration({ interfaceId:'INT-03', operationCode:'REGISTER_LATE_FINE', correlationId, status:'ACCEPTED', requestSummary:`${result.loan_code}:${result.late_days} días`, responseSummary:`${remote.fine_id}:${remote.monto}` });
      fine = { status:'REGISTERED', fine_id:remote.fine_id, amount:Number(remote.monto), state:fineStatus };
    } catch (err) {
      await recordIntegration({ interfaceId:'INT-03', operationCode:'REGISTER_LATE_FINE', correlationId, status:'RETRY_REQUIRED', requestSummary:`${result.loan_code}:${result.late_days} días`, errorCode:err.errorCode || 'DEPENDENCY_UNAVAILABLE' });
      fine = { status:'PENDING_EXTERNAL_CONFIRMATION', error_code:err.errorCode || 'DEPENDENCY_UNAVAILABLE' };
    }
  }
  await audit({ actorId:librarian.user_id, entity:'returns', entityId:result.return_id, action:'RETURN', summary:`CU-04 devolución; retraso=${result.late_days}` });
  return { ...result, fine };
}
