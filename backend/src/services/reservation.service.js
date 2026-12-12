import { withTransaction, query } from '../config/db.js';
import { AppError } from '../utils/errors.js';
import { code } from '../utils/ids.js';
import { findInstitutionalUser, validateUserEligibility } from './identity.service.js';
import { notifyUser } from './notification.service.js';
import { audit } from './audit.service.js';

async function createReservation({ borrower, creator, materialId, channel }) {
  await validateUserEligibility(borrower, { forReservation: true });
  const created = await withTransaction(async conn => {
    const [materials] = await conn.execute(`SELECT material_id FROM bibliographic_materials WHERE material_id=? AND status='ACTIVE' FOR UPDATE`, [materialId]);
    if (!materials.length) throw new AppError(404, 'COPY_NOT_FOUND', 'El material no existe o no está activo.');
    const [copies] = await conn.execute(
      `SELECT copy_id FROM copies WHERE material_id=? AND copy_status='AVAILABLE' ORDER BY copy_id LIMIT 1 FOR UPDATE`, [materialId]
    );
    if (!copies.length) throw new AppError(409, 'COPY_NOT_AVAILABLE', 'No hay ejemplares disponibles para reservar.');
    const [existing] = await conn.execute(
      `SELECT reservation_id FROM reservations WHERE user_id=? AND material_id=? AND reservation_status='ACTIVE' LIMIT 1 FOR UPDATE`,
      [borrower.user_id, materialId]
    );
    if (existing.length) throw new AppError(409, 'DUPLICATE_OPERATION', 'El usuario ya tiene una reserva activa para este material.');
    const reservationCode = code('RES');
    await conn.execute(
      `INSERT INTO reservations (reservation_code,user_id,material_id,reservation_status,copy_id,active_copy_id,reservation_channel,created_by)
       VALUES (?, ?, ?, 'ACTIVE', ?, ?, ?, ?)`,
      [reservationCode, borrower.user_id, materialId, copies[0].copy_id, copies[0].copy_id, channel, creator.user_id]
    );
    const [updated] = await conn.execute(`UPDATE copies SET copy_status='RESERVED' WHERE copy_id=? AND copy_status='AVAILABLE'`, [copies[0].copy_id]);
    if (updated.affectedRows !== 1) throw new AppError(409, 'RESOURCE_CONFLICT', 'El ejemplar cambió de estado durante la reserva.');
    const [result] = await conn.execute('SELECT reservation_id FROM reservations WHERE reservation_code=?', [reservationCode]);
    return { reservation_id: result[0].reservation_id, reservation_code: reservationCode, copy_id: copies[0].copy_id };
  });
  const notification = await notifyUser({
    userId: borrower.user_id, institutionalId: borrower.institutional_id,
    // Mensajería reconoce el identificador externo institucional; úsalo
    // primero para que el destinatario coincida con el registro de Grupo 7.
    recipient: borrower.institutional_id || borrower.email,
    reservationId: created.reservation_id,
    type: channel === 'ONLINE' ? 'RESERVATION_ONLINE' : 'RESERVATION_IN_PERSON',
    subject: 'Confirmación de reserva bibliográfica',
    body: `Su reserva ${created.reservation_code} fue registrada.`
  });
  await audit({ actorId:creator.user_id, entity:'reservations', entityId:created.reservation_id, action:'CREATE', summary:`CU-02 reserva ${channel}` });
  return { ...created, notification_status: notification.status };
}

export async function createOnlineReservation({ user, materialId }) {
  return createReservation({ borrower:user, creator:user, materialId, channel:'ONLINE' });
}

export async function createInPersonReservation({ creator, institutionalId, materialId }) {
  if (!creator.roles.includes('BIBLIOTECARIO')) throw new AppError(403, 'INSUFFICIENT_ROLE', 'Solo un bibliotecario puede registrar una reserva presencial.');
  const borrower = await findInstitutionalUser(institutionalId);
  return createReservation({ borrower, creator, materialId, channel:'IN_PERSON' });
}

export async function listMyReservations(user) {
  return query(
    `SELECT r.reservation_code, r.reservation_status, r.reservation_channel, r.reserved_at,
            m.material_code, m.title, c.copy_code
       FROM reservations r JOIN bibliographic_materials m ON m.material_id=r.material_id
       LEFT JOIN copies c ON c.copy_id=r.copy_id
      WHERE r.user_id=? ORDER BY r.reserved_at DESC LIMIT 100`, [user.user_id]
  );
}
