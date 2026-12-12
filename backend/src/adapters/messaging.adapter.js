import { env } from '../config/env.js';
import { externalRequest } from './http-client.js';
import { AppError } from '../utils/errors.js';

export async function requestNotification({ recipient, subject, body, correlationId }) {
  if (env.MESSAGING_MODE === 'stub') {
    if (process.env.MESSAGING_STUB_FAILURE === '1') throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', 'Stub de Mensajería configurado para simular indisponibilidad.');
    return { accepted: true, message_id: `MSG-STUB-${correlationId.slice(-12)}` };
  }
  if (!env.MESSAGING_SEND_PATH) throw new AppError(503, 'DEPENDENCY_NOT_CONFIGURED', 'INT-04 requiere que Grupo 7 confirme la ruta de Mensajería.');
  const data = await externalRequest({
    interfaceId: 'INT-04 Mensajería', method: 'POST',
    url: `${env.MESSAGING_BASE_URL}${env.MESSAGING_SEND_PATH}`,
    token: env.MESSAGING_API_TOKEN,
    caPath: env.MESSAGING_CA_CERT_PATH,
    correlationId,
    data: {
      origen: 'BIBLIOTECA',
      destinatarios: [recipient],
      asunto: subject,
      cuerpo: body,
      clave_idempotencia: correlationId
    }
  });
  // externalRequest solo retorna respuestas HTTP 2xx; el contrato de Grupo 7
  // define 201/200 como éxito y no exige `accepted` en el cuerpo.
  const accepted = typeof data?.accepted === 'boolean' ? data.accepted : true;
  return {
    ...(data && typeof data === 'object' ? data : {}),
    accepted,
    message_id: data?.message_id || data?.id_mensaje || null
  };
}
