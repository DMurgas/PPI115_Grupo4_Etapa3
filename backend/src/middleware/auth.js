import { jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { redis, redisKey } from '../config/redis.js';
import { query, withTransaction } from '../config/db.js';
import { AppError } from '../utils/errors.js';
import { readCookie } from '../utils/oidc-state.js';

const SESSION_COOKIE = 'biblioteca_session';
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function extractRoles(claims) {
  const raw = [
    ...(Array.isArray(claims.roles) ? claims.roles : []),
    ...(Array.isArray(claims.realm_access?.roles) ? claims.realm_access.roles : []),
    ...(Array.isArray(claims.resource_access?.[env.IDP_CLIENT_ID]?.roles) ? claims.resource_access[env.IDP_CLIENT_ID].roles : [])
  ];
  return [...new Set(raw.map(v => String(v).toUpperCase()).map(v => {
    if (v === 'DIRECTOR' || v === 'DIRECTOR_BIBLIOTECA') return 'DIRECTOR_BIBLIOTECA';
    return v;
  }))];
}

async function resolveLocalUser(claims) {
  const subject = String(claims.sub || '');
  const institutionalId = String(claims.institutional_id || claims.preferred_username || claims.username || '');
  if (!subject || !institutionalId) throw new AppError(403, 'IDENTITY_NOT_AUTHORIZED', 'La identidad no contiene los atributos institucionales requeridos.');
  let rows = await query(
    `SELECT user_id, institutional_id, identity_subject, full_name, email, user_type, status, card_code
       FROM users WHERE identity_subject = ? OR institutional_id = ? LIMIT 1`,
    [subject, institutionalId]
  );
  if (!rows.length && env.AUTH_AUTO_PROVISION) {
    const roleCodes = extractRoles(claims).filter(r => ['ESTUDIANTE','DOCENTE','BIBLIOTECARIO','DIRECTOR_BIBLIOTECA','EMPLEADO'].includes(r));
    const type = claims.user_type ? String(claims.user_type).toUpperCase() : (roleCodes[0] || 'ESTUDIANTE');
    const allowedTypes = ['ESTUDIANTE','DOCENTE','BIBLIOTECARIO','DIRECTOR','EMPLEADO'];
    if (!allowedTypes.includes(type) || !roleCodes.length) throw new AppError(403, 'IDENTITY_NOT_AUTHORIZED', 'La identidad no cuenta con un tipo de usuario o rol reconocido.');
    const fullName = String(claims.name || claims.given_name || institutionalId).slice(0,150);
    const email = claims.email ? String(claims.email).slice(0,190) : null;
    await query(
      `INSERT INTO users (institutional_id, identity_subject, full_name, email, user_type, status)
       VALUES (?, ?, ?, ?, ?, 'ACTIVE') ON DUPLICATE KEY UPDATE identity_subject=VALUES(identity_subject), full_name=VALUES(full_name), email=VALUES(email)`,
      [institutionalId, subject, fullName, email, type === 'DIRECTOR_BIBLIOTECA' ? 'DIRECTOR' : type]
    );
    const userRows = await query('SELECT user_id FROM users WHERE institutional_id = ? LIMIT 1', [institutionalId]);
    for (const roleCode of roleCodes) {
      const roleRows = await query('SELECT role_id FROM roles WHERE role_code = ? LIMIT 1', [roleCode]);
      if (roleRows.length) await query('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [userRows[0].user_id, roleRows[0].role_id]);
    }
    rows = await query(
      `SELECT user_id, institutional_id, identity_subject, full_name, email, user_type, status, card_code
         FROM users WHERE institutional_id = ? LIMIT 1`, [institutionalId]
    );
  }
  if (!rows.length || rows[0].status !== 'ACTIVE') throw new AppError(403, 'IDENTITY_NOT_AUTHORIZED', 'La identidad no está habilitada en Biblioteca.');
  const roleRows = await query(
    `SELECT r.role_code FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id WHERE ur.user_id = ?`,
    [rows[0].user_id]
  );
  const localRoles = roleRows.map(r => r.role_code);
  const trustedRoles = extractRoles(claims);
  // El usuario solo recibe los permisos asignados localmente; claims externos no elevan RBAC.
  return { ...rows[0], roles: localRoles, tokenRoles: trustedRoles, claims, localAccountLinked: true };
}

export async function resolveOidcLocalUser(issuer, subject, identity = {}) {
  const allowedRoles = new Set(['ESTUDIANTE', 'DOCENTE', 'BIBLIOTECARIO', 'DIRECTOR_BIBLIOTECA']);
  const campusRoles = [...new Set((Array.isArray(identity.roles) ? identity.roles : [])
    .map(role => String(role).toUpperCase())
    .filter(role => allowedRoles.has(role)))];
  let rows = await query(
    `SELECT user_id, institutional_id, identity_issuer, identity_subject, full_name, email, user_type, status, card_code
       FROM users WHERE identity_issuer = ? AND identity_subject = ? LIMIT 1`,
    [issuer, subject]
  );
  if (rows.length && rows[0].status !== 'ACTIVE') {
    throw new AppError(403, 'IDENTITY_NOT_AUTHORIZED', 'La cuenta vinculada no está activa en Biblioteca.');
  }
  if (!rows.length) {
    const roles = campusRoles;
    if (!identity.fullName || !roles.length) {
      throw new AppError(403, 'IDENTITY_NOT_AUTHORIZED', 'La cuenta OIDC no presenta un perfil de Biblioteca autorizado.');
    }

    // Campus identities become local domain profiles only through the verified
    // issuer + subject pair. institutional_id is stored as profile data and is
    // never used to find or attach an existing account. If Campus omits it, keep
    // the session authenticated but unlinked so domain operations remain blocked.
    const institutionalId = typeof identity.institutionalId === 'string'
      ? identity.institutionalId.trim()
      : '';
    const userTypeByRole = [
      ['DIRECTOR_BIBLIOTECA', 'DIRECTOR'],
      ['BIBLIOTECARIO', 'BIBLIOTECARIO'],
      ['DOCENTE', 'DOCENTE'],
      ['ESTUDIANTE', 'ESTUDIANTE']
    ];
    const userType = userTypeByRole.find(([role]) => roles.includes(role))?.[1];
    if (institutionalId && institutionalId.length <= 30 && userType) {
      const existingInstitutionalId = await query(
        'SELECT user_id FROM users WHERE institutional_id = ? LIMIT 1',
        [institutionalId]
      );
      if (!existingInstitutionalId.length) {
        await withTransaction(async conn => {
          const [inserted] = await conn.execute(
            `INSERT INTO users (institutional_id, identity_issuer, identity_subject, full_name, email, user_type, status)
             VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')`,
            [institutionalId, issuer, subject, String(identity.fullName).slice(0, 150), identity.email || null, userType]
          );
          for (const roleCode of roles) {
            const [roleRows] = await conn.execute('SELECT role_id FROM roles WHERE role_code = ? LIMIT 1', [roleCode]);
            if (roleRows.length) {
              await conn.execute('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [inserted.insertId, roleRows[0].role_id]);
            }
          }
        });
        rows = await query(
          `SELECT user_id, institutional_id, identity_issuer, identity_subject, full_name, email, user_type, status, card_code
             FROM users WHERE identity_issuer = ? AND identity_subject = ? LIMIT 1`,
          [issuer, subject]
        );
      }
    }

    if (rows.length) {
      const roleRows = await query(
        `SELECT r.role_code FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id WHERE ur.user_id = ?`,
        [rows[0].user_id]
      );
      return { ...rows[0], roles: roleRows.map(row => row.role_code), campusRoles, localAccountLinked: true };
    }
    return {
      user_id: null,
      institutional_id: institutionalId || null,
      identity_issuer: issuer,
      identity_subject: subject,
      full_name: identity.fullName,
      email: identity.email || null,
      user_type: identity.userType,
      status: 'ACTIVE',
      card_code: null,
      roles,
      campusRoles,
      localAccountLinked: false
    };
  }
  const roleRows = await query(
    `SELECT r.role_code FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id WHERE ur.user_id = ?`,
    [rows[0].user_id]
  );
  return { ...rows[0], roles: roleRows.map(row => row.role_code), campusRoles, localAccountLinked: true };
}

async function authenticateOidcSession(req, res) {
  const sessionId = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!SESSION_ID_PATTERN.test(sessionId)) throw new AppError(401, 'SESSION_MISSING', 'Inicia sesión con Campus para continuar.');

  let session;
  try {
    const serialized = await redis.get(redisKey(`session:${sessionId}`));
    if (!serialized) throw new AppError(401, 'SESSION_EXPIRED', 'La sesión de Campus expiró. Inicia sesión nuevamente.');
    session = JSON.parse(serialized);
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof SyntaxError) throw new AppError(401, 'SESSION_INVALID', 'La sesión de Biblioteca no es válida.');
    throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'El Almacén de Sesiones no está disponible.');
  }
  if (session.issuer !== env.IDP_ISSUER_URL || !session.subject || Number(session.expiresAt) <= Math.floor(Date.now() / 1000)) {
    await redis.del(redisKey(`session:${sessionId}`));
    throw new AppError(401, 'SESSION_EXPIRED', 'La sesión de Campus expiró. Inicia sesión nuevamente.');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const expectedOrigin = new URL(env.APP_BASE_URL).origin;
    if (req.get('origin') !== expectedOrigin) {
      throw new AppError(403, 'CSRF_ORIGIN_REJECTED', 'El origen de la solicitud no está autorizado.');
    }
  }

  req.user = await resolveOidcLocalUser(session.issuer, session.subject, session);
  req.auth = { sessionId, exp: session.expiresAt, claims: { iss: session.issuer, sub: session.subject } };
  res.setHeader('Cache-Control', 'no-store');
}

export async function requireAuth(req, res, next) {
  try {
    if (env.AUTH_MODE === 'oidc') {
      await authenticateOidcSession(req, res);
      return next();
    }

    const header = req.headers.authorization || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new AppError(401, 'TOKEN_MISSING', 'Se requiere un token Bearer válido.');
    let verified;
    try {
      if (env.AUTH_MODE === 'stub') {
        if (!env.JWT_DEV_SECRET) throw new AppError(503, 'AUTH_CONFIGURATION_ERROR', 'El secreto de autenticación local no está configurado.');
        verified = await jwtVerify(match[1], new TextEncoder().encode(env.JWT_DEV_SECRET), {
          issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE, clockTolerance: env.IDP_CLOCK_SKEW_SECONDS
        });
      } else throw new AppError(401, 'TOKEN_INVALID', 'El token Bearer no está habilitado en el modo institucional.');
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err?.code === 'ERR_JWT_EXPIRED') throw new AppError(401, 'TOKEN_EXPIRED', 'El token ha expirado.');
      if (err?.code === 'ERR_JWKS_TIMEOUT' || err?.code === 'ERR_JWKS_NO_MATCHING_KEY' && env.AUTH_MODE === 'oidc') {
        throw new AppError(503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'No fue posible validar el token con el proveedor de identidad.');
      }
      throw new AppError(401, 'TOKEN_INVALID', 'El token no es válido.');
    }
    let claims = verified.payload;
    if (!claims.jti) throw new AppError(401, 'TOKEN_INVALID', 'El token no contiene identificador de revocación (jti).');
    try {
      if (env.TESTING_ENABLED && env.NODE_ENV !== 'production' && process.env.REDIS_STUB_FAILURE === '1') {
        throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'Falla de Redis inyectada para pruebas de laboratorio.');
      }
      if (await redis.exists(redisKey(`revoked:${claims.jti}`))) throw new AppError(401, 'TOKEN_REVOKED', 'La sesión fue cerrada o revocada.');
      if (!(await redis.exists(redisKey(`session:${claims.jti}`)))) throw new AppError(401, 'TOKEN_SESSION_NOT_ACTIVE', 'La sesión no está activa en el Almacén de Sesiones compartido.');
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'El Almacén de Sesiones no está disponible.');
    }
    try {
      req.user = await resolveLocalUser(claims);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw err;
    }
    req.auth = { claims, token: match[1], exp: claims.exp, jti: claims.jti };
    next();
  } catch (err) { next(err); }
}

export function requireRoles(...allowed) {
  const valid = new Set(allowed.map(x => String(x).toUpperCase()));
  return (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'TOKEN_MISSING', 'Se requiere autenticación.'));
    if (!req.user.roles.some(role => valid.has(role))) return next(new AppError(403, 'INSUFFICIENT_ROLE', 'El rol no tiene permiso para realizar esta operación.'));
    next();
  };
}

export function requireBorrowerRole(req, res, next) {
  const roles = req.user?.roles || [];
  const campusRoles = req.user?.campusRoles || [];
  // La dirección tiene acceso de consulta; ese rol prevalece aunque el IdP
  // entregue además un rol de estudiante o docente para la misma identidad.
  if (roles.includes('DIRECTOR_BIBLIOTECA') || campusRoles.includes('DIRECTOR_BIBLIOTECA')) {
    return next(new AppError(403, 'INSUFFICIENT_ROLE', 'El rol de dirección tiene acceso de solo lectura.'));
  }
  if (!roles.some(role => role === 'ESTUDIANTE' || role === 'DOCENTE')) {
    return next(new AppError(403, 'INSUFFICIENT_ROLE', 'Solo estudiantes y docentes pueden realizar reservas.'));
  }
  next();
}

export function requireLibrarianOperator(req, res, next) {
  const roles = req.user?.roles || [];
  const campusRoles = req.user?.campusRoles || [];
  if (roles.includes('DIRECTOR_BIBLIOTECA') || campusRoles.includes('DIRECTOR_BIBLIOTECA')) {
    return next(new AppError(403, 'INSUFFICIENT_ROLE', 'El rol de dirección tiene acceso de solo lectura.'));
  }
  if (!roles.includes('BIBLIOTECARIO')) {
    return next(new AppError(403, 'INSUFFICIENT_ROLE', 'Solo un bibliotecario puede realizar esta operación.'));
  }
  next();
}

export function requireDirectorViewer(req, res, next) {
  const localRoles = req.user?.roles || [];
  const campusRoles = req.user?.campusRoles || [];
  if (!localRoles.includes('DIRECTOR_BIBLIOTECA') && !campusRoles.includes('DIRECTOR_BIBLIOTECA')) {
    return next(new AppError(403, 'INSUFFICIENT_ROLE', 'Esta consulta está reservada a la Dirección de Biblioteca.'));
  }
  next();
}

export function requireLocalAccount(req, res, next) {
  if (!req.user?.user_id) {
    return next(new AppError(403, 'LOCAL_ACCOUNT_REQUIRED', 'La cuenta Campus inició sesión, pero aún necesita un registro local de Biblioteca para esta operación.'));
  }
  next();
}

export async function revokeCurrentToken(req) {
  if (req.auth?.sessionId) {
    try {
      await redis.del(redisKey(`session:${req.auth.sessionId}`));
      return true;
    } catch {
      throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'No fue posible cerrar la sesión de Campus.');
    }
  }
  const { jti, exp } = req.auth || {};
  if (!jti) throw new AppError(401, 'TOKEN_INVALID', 'No se pudo identificar la sesión.');
  const ttl = Math.max(1, Math.min(Number(exp || 0) - Math.floor(Date.now() / 1000), env.SESSION_TTL_SECONDS));
  try {
    await redis.set(redisKey(`revoked:${jti}`), '1', { EX: ttl });
    await redis.del(redisKey(`session:${jti}`));
  } catch {
    throw new AppError(503, 'SESSION_STORE_UNAVAILABLE', 'No fue posible revocar la sesión en el Almacén de Sesiones.');
  }
  return true;
}
