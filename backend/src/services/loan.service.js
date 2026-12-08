import { withTransaction } from '../config/db.js';
import { AppError } from '../utils/errors.js';
import { code } from '../utils/ids.js';
import { findInstitutionalUser, validateUserEligibility } from './identity.service.js';
import { audit } from './audit.service.js';

export async function registerLoan({ librarian, institutionalId, copyCode, loanType, dueAt }) {
  if (!librarian.roles.includes('BIBLIOTECARIO')) throw new AppError(403, 'INSUFFICIENT_ROLE', 'Solo un bibliotecario puede registrar préstamos.');
  let borrower;
  try { borrower = await findInstitutionalUser(institutionalId); }
  catch (err) {
    if (err.errorCode === 'USER_NOT_FOUND') throw new AppError(422, 'USER_IDENTITY_UNRESOLVED', 'No se pudo resolver una identidad de usuario institucional válida para el préstamo.');
    throw err;
  }
  await validateUserEligibility(borrower, { loanType });
  const due = new Date(dueAt);
  if (!dueAt || Number.isNaN(due.getTime()) || due.getTime() <= Date.now()) {
    throw new AppError(400, 'INVALID_REQUEST', 'due_at es obligatorio y debe ser una fecha futura ISO-8601.');
  }
  const created = await withTransaction(async conn => {
    const [copies] = await conn.execute(
      `SELECT copy_id, material_id, copy_status FROM copies WHERE copy_code=? FOR UPDATE`, [copyCode]
    );
    if (!copies.length) throw new AppError(404, 'COPY_NOT_FOUND', 'El ejemplar bibliográfico no existe.');
    const copy = copies[0];
    let reservation = null;
    if (copy.copy_status === 'RESERVED') {
      const [reservations] = await conn.execute(
        `SELECT reservation_id FROM reservations WHERE copy_id=? AND user_id=? AND reservation_status='ACTIVE' FOR UPDATE`,
        [copy.copy_id, borrower.user_id]
      );
      if (!reservations.length) throw new AppError(409, 'COPY_NOT_AVAILABLE', 'El ejemplar está reservado para otro usuario.');
      reservation = reservations[0];
    } else if (copy.copy_status !== 'AVAILABLE') {
      throw new AppError(409, 'COPY_NOT_AVAILABLE', 'El ejemplar no está disponible para préstamo.');
    }
    const loanCode = code('LOAN');
    await conn.execute(
      `INSERT INTO loans (loan_code,copy_id,active_copy_id,user_id,registered_by,loan_type,loan_status,loaned_at,due_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', UTC_TIMESTAMP(), ?)`,
      [loanCode, copy.copy_id, copy.copy_id, borrower.user_id, librarian.user_id, loanType, due.toISOString().slice(0,19).replace('T',' ')]
    );
    const [update] = await conn.execute(
      `UPDATE copies SET copy_status='ON_LOAN' WHERE copy_id=? AND copy_status IN ('AVAILABLE','RESERVED')`, [copy.copy_id]
    );
    if (update.affectedRows !== 1) throw new AppError(409, 'RESOURCE_CONFLICT', 'El ejemplar cambió de estado durante la operación.');
    if (reservation) {
      await conn.execute(`UPDATE reservations SET reservation_status='FULFILLED', active_copy_id=NULL, fulfilled_at=UTC_TIMESTAMP() WHERE reservation_id=?`, [reservation.reservation_id]);
    }
    const [rows] = await conn.execute('SELECT loan_id FROM loans WHERE loan_code=?', [loanCode]);
    return { loan_id: rows[0].loan_id, loan_code: loanCode, copy_id: copy.copy_id, due_at: due.toISOString() };
  });
  await audit({ actorId:librarian.user_id, entity:'loans', entityId:created.loan_id, action:'CREATE', summary:`CU-03 préstamo ${loanType}` });
  return { ...created, borrower: { institutional_id:borrower.institutional_id, full_name:borrower.full_name } };
}
