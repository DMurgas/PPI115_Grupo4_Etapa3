import { query } from '../config/db.js';
import { notifyUser } from './notification.service.js';

export async function processOverdueNotifications({ limit = 500 } = {}) {
  const overdue = await query(
    `SELECT l.loan_id,l.loan_code,l.due_at,u.user_id,u.institutional_id,u.email
       FROM loans l JOIN users u ON u.user_id=l.user_id
      WHERE l.loan_status='ACTIVE' AND l.due_at < UTC_TIMESTAMP()
      ORDER BY l.due_at LIMIT ?`, [limit]
  );
  let accepted=0, failed=0, skipped=0;
  for (const loan of overdue) {
    const result = await notifyUser({
      userId:loan.user_id, institutionalId:loan.institutional_id, recipient:loan.institutional_id || loan.email,
      loanId:loan.loan_id, type:'LOAN_OVERDUE',
      subject:'Material bibliográfico pendiente de devolución',
      body:`El préstamo ${loan.loan_code} superó su fecha de vencimiento.`,
      idempotencyKey:`LOAN_OVERDUE:${loan.loan_id}`
    });
    if (result.duplicate) skipped++;
    else if (result.status==='ACCEPTED') accepted++;
    else failed++;
  }
  return { scanned:overdue.length, accepted, failed, skipped };
}
