import { query } from '../config/db.js';
import { idempotency } from '../utils/ids.js';

export async function recordIntegration({ interfaceId, operationCode, correlationId = idempotency(interfaceId), direction = 'OUTBOUND', status, requestSummary = null, responseSummary = null, errorCode = null }) {
  await query(
    `INSERT INTO external_integration_events
      (interface_id, operation_code, correlation_id, direction, event_status, request_summary, response_summary, error_code)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE event_status=VALUES(event_status), response_summary=VALUES(response_summary), error_code=VALUES(error_code)`,
    [interfaceId, operationCode, correlationId, direction, status, requestSummary?.slice(0,500) || null, responseSummary?.slice(0,500) || null, errorCode]
  );
  return correlationId;
}

export async function audit({ actorId, entity, entityId, action, summary }) {
  await query(
    `INSERT INTO audit_events (actor_user_id, entity_name, entity_id, action, summary) VALUES (?, ?, ?, ?, ?)`,
    [actorId || null, entity, String(entityId), action, summary?.slice(0,500) || null]
  );
}
