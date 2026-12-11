import { AppError } from './errors.js';

export function readCampusUserInfo(profile, verifiedSubject) {
  if (!profile || typeof profile !== 'object' || typeof profile.sub !== 'string' || !profile.sub) {
    throw new AppError(503, 'UPSTREAM_INVALID_RESPONSE', 'El perfil INT-05 no contiene el atributo sub.');
  }
  if (profile.sub !== verifiedSubject) {
    throw new AppError(401, 'IDENTITY_PROFILE_MISMATCH', 'El perfil de Campus no corresponde al sujeto autenticado.');
  }

  const rawInstitutionalId = profile.institutional_id;
  const institutionalId = (typeof rawInstitutionalId === 'string' || typeof rawInstitutionalId === 'number')
    ? String(rawInstitutionalId).trim() || null
    : null;

  return { profile, institutionalId };
}
