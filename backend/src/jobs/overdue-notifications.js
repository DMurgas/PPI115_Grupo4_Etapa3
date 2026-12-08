import { processOverdueNotifications } from '../services/overdue-notification.service.js';
import { pool } from '../config/db.js';

try {
  const result = await processOverdueNotifications();
  console.log(JSON.stringify({ job:'LOAN_OVERDUE_NOTIFICATIONS', ...result }));
} catch (err) {
  console.error(JSON.stringify({ job:'LOAN_OVERDUE_NOTIFICATIONS', error_code:err.errorCode||'JOB_FAILED', message:err.message }));
  process.exitCode=1;
} finally {
  try { await pool.end(); } catch {}
}
