import { query } from '../config/db.js';
export async function pendingLibraryFines(institutionalId) {
  const users = await query('SELECT user_id FROM users WHERE institutional_id=? AND status=\'ACTIVE\' LIMIT 1', [institutionalId]);
  if (!users.length) return { exists:false, solvente:false, multas:[], multas_detalle:[] };
  const rows = await query(
    `SELECT colecturia_fine_id, amount, fine_status, days_late
       FROM library_fines WHERE institutional_id=? AND fine_status='PENDING'
      ORDER BY received_at`, [institutionalId]
  );
  return {
    exists:true,
    solvente: rows.length === 0,
    multas: rows.map(f => ({ concepto: f.days_late ? `Retraso en devolución (${f.days_late} día(s))` : 'Multa bibliotecaria pendiente', monto: Number(f.amount) })),
    multas_detalle: rows.map(f => ({ identificador: f.colecturia_fine_id, monto: Number(f.amount), estado: f.fine_status, dias_retraso:f.days_late }))
  };
}
