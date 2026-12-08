import { query } from '../config/db.js';
import { getCardValidity } from '../adapters/card.adapter.js';
import { checkStudentSolvency } from '../adapters/colecturia.adapter.js';
import { AppError } from '../utils/errors.js';

export async function findInstitutionalUser(identifier) {
  const rows = await query(
    `SELECT user_id, institutional_id, identity_subject, full_name, email, user_type, status, card_code
       FROM users WHERE institutional_id = ? LIMIT 1`, [identifier]
  );
  if (!rows.length || rows[0].status !== 'ACTIVE') throw new AppError(404, 'USER_NOT_FOUND', 'No se encontró un usuario institucional activo.');
  return rows[0];
}

export async function validateUserEligibility(user, { forReservation = false, loanType = null } = {}) {
  if (!['ESTUDIANTE','DOCENTE'].includes(user.user_type)) {
    throw new AppError(422, 'USER_TYPE_NOT_ELIGIBLE', 'Solo estudiantes y docentes pueden reservar o recibir préstamos bibliográficos.');
  }
  const card = await getCardValidity(user.card_code);
  if (!card.vigente) throw new AppError(422, 'CARD_EXPIRED', 'El carné institucional no está vigente.');
  if (loanType === 'EXTERNAL' && card.daysRemaining < 15) {
    throw new AppError(422, 'CARD_VALIDITY_BELOW_15_DAYS', 'El préstamo externo requiere al menos 15 días de vigencia del carné.');
  }
  if (user.user_type === 'ESTUDIANTE') {
    const solvency = await checkStudentSolvency(user.institutional_id);
    if (!solvency.solvente) {
      throw new AppError(422, 'STUDENT_NOT_SOLVENT', 'Colecturía reporta que el estudiante no está solvente.', { rubros: solvency.rubros || [] });
    }
  }
  return { card, solvency: user.user_type === 'ESTUDIANTE' ? 'VERIFIED' : 'NOT_APPLICABLE' };
}
