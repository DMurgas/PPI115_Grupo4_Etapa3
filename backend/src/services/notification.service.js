import { query } from '../config/db.js';
import { requestNotification } from '../adapters/messaging.adapter.js';
import { idempotency } from '../utils/ids.js';
import { recordIntegration } from './audit.service.js';

export async function notifyUser({ userId, institutionalId, recipient = null, reservationId = null, loanId = null, type, subject, body, idempotencyKey = null }) {
  const key = idempotencyKey || idempotency('INT04');
  await query(
    `INSERT INTO notification_events (idempotency_key, user_id, reservation_id, loan_id, notification_type, channel, delivery_status, payload_summary)
     VALUES (?, ?, ?, ?, ?, 'INSTITUTIONAL', 'PENDING', ?)
     ON DUPLICATE KEY UPDATE idempotency_key=VALUES(idempotency_key)`,
    [key, userId, reservationId, loanId, type, `Destinatario ${institutionalId}: ${subject}`.slice(0,500)]
  );
  const rows = await query('SELECT notification_id, delivery_status FROM notification_events WHERE idempotency_key = ?', [key]);
  const notificationId = rows[0].notification_id;
  if (rows[0].delivery_status === 'ACCEPTED' || rows[0].delivery_status === 'DELIVERED') return { status:rows[0].delivery_status, notificationId, duplicate:true };
  try {
    const result = await requestNotification({ recipient: recipient || institutionalId, subject, body, correlationId: key });
    await query(
      `UPDATE notification_events SET delivery_status=?, external_message_id=? WHERE notification_id=?`,
      [result.accepted ? 'ACCEPTED' : 'FAILED', result.message_id || null, notificationId]
    );
    await recordIntegration({ interfaceId:'INT-04', operationCode:'SEND_NOTIFICATION', correlationId:key, status:result.accepted?'ACCEPTED':'FAILED', requestSummary:subject, responseSummary:result.message_id || '', errorCode:result.accepted?null:'NOTIFICATION_REJECTED' });
    return { status: result.accepted ? 'ACCEPTED' : 'FAILED', notificationId };
  } catch (err) {
    await query(`UPDATE notification_events SET delivery_status='FAILED', error_code=? WHERE notification_id=?`, [err.errorCode || 'NOTIFICATION_UNAVAILABLE', notificationId]);
    await recordIntegration({ interfaceId:'INT-04', operationCode:'SEND_NOTIFICATION', correlationId:key, status:'FAILED', requestSummary:subject, errorCode:err.errorCode || 'NOTIFICATION_UNAVAILABLE' });
    return { status: 'FAILED', notificationId };
  }
}
