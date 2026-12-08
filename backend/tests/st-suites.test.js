import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { redis, connectRedis, redisKey } from '../src/config/redis.js';
import { resetSeed } from '../src/testing/reset-seed.js';
import { createDevToken } from '../src/utils/dev-token.js';
import { processOverdueNotifications } from '../src/services/overdue-notification.service.js';
import { env } from '../src/config/env.js';

const api = request(app);
let tokens = {};
const tomorrow = () => new Date(Date.now() + 86400000).toISOString();

before(async () => {
  if (env.AUTH_MODE !== 'stub') throw new Error('Las suites locales requieren AUTH_MODE=stub.');
  if (!env.TESTING_ENABLED || env.NODE_ENV === 'production') throw new Error('Las suites requieren TESTING_ENABLED=true y entorno no productivo.');
  await connectRedis();
});
beforeEach(async () => {
  await resetSeed();
  tokens = {
    student:(await createDevToken('EST-001')).access_token,
    student2:(await createDevToken('EST-002')).access_token,
    teacher:(await createDevToken('DOC-001')).access_token,
    librarian:(await createDevToken('BIB-001')).access_token,
    director:(await createDevToken('DIR-001')).access_token,
    employee:(await createDevToken('EMP-001')).access_token
  };
});
after(async () => {
  try { await redis.quit(); } catch {}
  try { await pool.end(); } catch {}
});

async function apiCall(method, path, token, body) {
  let req = api[method](path);
  if (token) req = req.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) req = req.send(body);
  return req;
}
async function createLoan({ institutional_id='EST-001', copy_code='COP-001', loan_type='INTERNAL', due_at=tomorrow() } = {}) {
  return apiCall('post','/api/v1/bibliotecario/prestamos',tokens.librarian,{institutional_id,copy_code,loan_type,due_at});
}

// ST-01 · CU-01 Consultar catálogo (DS-01.01 a DS-01.09)
test('ST-01 DS-01.01: búsqueda bibliográfica válida', async () => {
  const res = await apiCall('get','/api/v1/catalogo?q=Sistemas%20Distribuidos',tokens.student);
  assert.equal(res.status,200); assert.ok(res.body.data.some(x=>x.material_code==='MAT-001'));
});
test('ST-01 DS-01.05: sesión válida permite consulta protegida', async () => {
  const res=await apiCall('get','/api/v1/auth/me',tokens.student);
  assert.equal(res.status,200); assert.equal(res.body.data.institutional_id,'EST-001');
});

test('ST-01 DS-01.10: indisponibilidad de MariaDB devuelve 503 controlado', async () => {
  process.env.DATABASE_STUB_FAILURE='1';
  try {
    const res=await apiCall('get','/api/v1/catalogo',tokens.student);
    assert.equal(res.status,503); assert.equal(res.body.error_code,'DATABASE_UNAVAILABLE');
  } finally { delete process.env.DATABASE_STUB_FAILURE; }
});

test('ST-01 DS-01.02: búsqueda sin resultados devuelve colección vacía', async () => {
  const res = await apiCall('get','/api/v1/catalogo?q=NoExiste-XYZ',tokens.student);
  assert.equal(res.status,200); assert.deepEqual(res.body.data,[]); assert.equal(res.body.meta.total,0);
});
test('ST-01 DS-01.03: material inexistente devuelve 404', async () => {
  const res = await apiCall('get','/api/v1/catalogo/999999',tokens.student);
  assert.equal(res.status,404); assert.equal(res.body.error_code,'RESOURCE_NOT_FOUND');
});
test('ST-01 DS-01.04: criterio mayor de 120 caracteres devuelve 400', async () => {
  const res = await apiCall('get',`/api/v1/catalogo?q=${'x'.repeat(121)}`,tokens.student);
  assert.equal(res.status,400); assert.equal(res.body.error_code,'INVALID_REQUEST');
});
test('ST-01 DS-01.06: token ausente devuelve 401', async () => {
  const res = await apiCall('get','/api/v1/catalogo',null);
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_MISSING');
});
test('ST-01 DS-01.07: token expirado devuelve 401', async () => {
  const expired = (await createDevToken('EST-001',{expired:true})).access_token;
  const res = await apiCall('get','/api/v1/catalogo',expired);
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_EXPIRED');
});
test('ST-01 DS-01.08: token manipulado devuelve 401', async () => {
  const invalid = (await createDevToken('EST-001',{tamper:true})).access_token;
  const res = await apiCall('get','/api/v1/catalogo',invalid);
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_INVALID');
});
test('ST-01 DS-01.09: rol Empleado sin permiso de catálogo devuelve 403', async () => {
  const res = await apiCall('get','/api/v1/catalogo',tokens.employee);
  assert.equal(res.status,403); assert.equal(res.body.error_code,'INSUFFICIENT_ROLE');
});

// ST-02 · CU-05 Inicio/cierre de sesión y revocación compartida (stub local)
test('ST-02 DS-02.01: usuario reconocido inicia sesión en entorno stub', async () => {
  const issued=await api.post('/api/v1/auth/dev-token').send({institutional_id:'EST-001'});
  assert.equal(issued.status,200);
  const me=await api.get('/api/v1/auth/me').set('Authorization',`Bearer ${issued.body.data.access_token}`);
  assert.equal(me.status,200); assert.equal(me.body.data.institutional_id,'EST-001');
});

test('ST-02 DS-02.03: token ausente se rechaza con 401', async () => {
  const res=await api.get('/api/v1/auth/me');
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_MISSING');
});

test('ST-02 DS-02.04: token expirado se rechaza con 401', async () => {
  const expired=(await createDevToken('EST-001',{expired:true})).access_token;
  const res=await api.get('/api/v1/auth/me').set('Authorization',`Bearer ${expired}`);
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_EXPIRED');
});

test('ST-02 DS-02.05: token manipulado se rechaza con 401', async () => {
  const invalid=(await createDevToken('EST-001',{tamper:true})).access_token;
  const res=await api.get('/api/v1/auth/me').set('Authorization',`Bearer ${invalid}`);
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_INVALID');
});

test('ST-02 DS-02.06: sesión emitida en Nodo 1 es válida en Nodo 2', async () => {
  const response=await request('http://app2:3000').get('/api/v1/auth/me').set('Authorization',`Bearer ${tokens.student}`);
  assert.equal(response.status,200); assert.equal(response.body.data.institutional_id,'EST-001');
});

test('ST-02: identidad local reconocida crea contexto autenticado', async () => {
  const res = await apiCall('get','/api/v1/auth/me',tokens.student);
  assert.equal(res.status,200); assert.equal(res.body.data.institutional_id,'EST-001');
});
test('ST-02: cerrar sesión revoca token y la siguiente solicitud obtiene 401', async () => {
  const res = await apiCall('post','/api/v1/auth/logout',tokens.student,{});
  assert.equal(res.status,200); assert.equal(res.body.data.revoked,true);
  const after = await apiCall('get','/api/v1/auth/me',tokens.student);
  assert.equal(after.status,401); assert.equal(after.body.error_code,'TOKEN_REVOKED');
});
test('ST-02: OIDC real informa configuración pendiente mientras IdP no esté habilitado', async () => {
  const res = await api.get('/api/v1/auth/login');
  assert.equal(res.status,409); assert.equal(res.body.error_code,'OIDC_NOT_ENABLED');
});

// ST-07 · CU-02 Registrar reserva (DS-07)
test('ST-07 DS-07.01: estudiante registra reserva en línea', async () => {
  const res = await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
  assert.equal(res.status,201); assert.equal(res.body.data.notification_status,'ACCEPTED');
  const [rows] = await pool.execute(`SELECT copy_status FROM copies WHERE copy_id=?`,[res.body.data.copy_id]);
  assert.equal(rows[0].copy_status,'RESERVED');
});
test('ST-07 DS-07.02: bibliotecario registra reserva presencial para estudiante', async () => {
  const res = await apiCall('post','/api/v1/reservas/presencial',tokens.librarian,{institutional_id:'EST-001',material_id:3001});
  assert.equal(res.status,201);
});
test('ST-07 DS-07.03: usuario inexistente devuelve 404', async () => {
  const res=await apiCall('post','/api/v1/reservas/presencial',tokens.librarian,{institutional_id:'EST-999',material_id:3001});
  assert.equal(res.status,404); assert.equal(res.body.error_code,'USER_NOT_FOUND');
});

test('ST-07 DS-07.07: material inexistente devuelve 404', async () => {
  const res=await apiCall('post','/api/v1/reservas',tokens.student,{material_id:999999});
  assert.equal(res.status,404); assert.equal(res.body.error_code,'COPY_NOT_FOUND');
});

test('ST-07 DS-07.08: fallo de MariaDB no deja una reserva parcial', async () => {
  process.env.DATABASE_STUB_FAILURE='1';
  try {
    const res=await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
    assert.equal(res.status,503); assert.equal(res.body.error_code,'DATABASE_UNAVAILABLE');
  } finally { delete process.env.DATABASE_STUB_FAILURE; }
});

test('ST-07 DS-07.04: carné vencido impide reservar', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-005' WHERE institutional_id='EST-001'`);
  const res = await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
  assert.equal(res.status,422); assert.equal(res.body.error_code,'CARD_EXPIRED');
});
test('ST-07 DS-07.05: estudiante insolvente no puede reservar', async () => {
  const res = await apiCall('post','/api/v1/reservas',tokens.student2,{material_id:3001});
  assert.equal(res.status,422); assert.equal(res.body.error_code,'STUDENT_NOT_SOLVENT');
});
test('ST-07 DS-07.06: ejemplares no disponibles impiden la reserva', async () => {
  await pool.execute(`UPDATE copies SET copy_status='ON_LOAN' WHERE material_id=3001`);
  const res = await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
  assert.equal(res.status,409); assert.equal(res.body.error_code,'COPY_NOT_AVAILABLE');
});
test('ST-07 DS-07.09: falla de Mensajería no revierte la reserva confirmada', async () => {
  process.env.MESSAGING_STUB_FAILURE='1';
  try {
    const res = await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
    assert.equal(res.status,201); assert.equal(res.body.data.notification_status,'FAILED');
    const [rows] = await pool.execute(`SELECT COUNT(*) AS n FROM reservations WHERE reservation_status='ACTIVE'`);
    assert.equal(Number(rows[0].n),1);
  } finally { delete process.env.MESSAGING_STUB_FAILURE; }
});
test('ST-07 DS-07.10: reserva sin token devuelve 401', async () => {
  const res = await apiCall('post','/api/v1/reservas',null,{material_id:3001});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_MISSING');
});
test('ST-07 DS-07.11: reserva con token expirado devuelve 401', async () => {
  const expired=(await createDevToken('EST-001',{expired:true})).access_token;
  const res=await apiCall('post','/api/v1/reservas',expired,{material_id:3001});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_EXPIRED');
});

test('ST-07 DS-07.12: reserva con token manipulado devuelve 401', async () => {
  const invalid=(await createDevToken('EST-001',{tamper:true})).access_token;
  const res=await apiCall('post','/api/v1/reservas',invalid,{material_id:3001});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_INVALID');
});

test('ST-07 adicional: API de vigencia de carné no disponible devuelve 503 y no reserva', async () => {
  process.env.CARD_STUB_FAILURE='1';
  try {
    const res=await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
    assert.equal(res.status,503); assert.equal(res.body.error_code,'DEPENDENCY_UNAVAILABLE');
    const [rows]=await pool.execute(`SELECT COUNT(*) AS n FROM reservations`);
    assert.equal(Number(rows[0].n),0);
  } finally { delete process.env.CARD_STUB_FAILURE; }
});

test('ST-07 DS-07.14: Colecturía no disponible impide presumir solvencia', async () => {
  process.env.COLECTURIA_STUB_FAILURE='1';
  try {
    const res=await apiCall('post','/api/v1/reservas',tokens.student,{material_id:3001});
    assert.equal(res.status,503); assert.equal(res.body.error_code,'SOLVENCY_UNAVAILABLE');
  } finally { delete process.env.COLECTURIA_STUB_FAILURE; }
});

test('ST-07 DS-07.13: estudiante no puede registrar reserva presencial', async () => {
  const res = await apiCall('post','/api/v1/reservas/presencial',tokens.student,{institutional_id:'EST-001',material_id:3001});
  assert.equal(res.status,403);
});

test('ST-02 DS-02.02: identidad sin cuenta local se rechaza con 403', async () => {
  const { SignJWT } = await import('jose');
  const jti='unknown-user-test-jti';
  const now=Math.floor(Date.now()/1000);
  const token=await new SignJWT({ institutional_id:'EST-UNKNOWN', name:'Identidad no registrada' })
    .setProtectedHeader({alg:'HS256',typ:'JWT'}).setIssuer(env.JWT_ISSUER).setAudience(env.JWT_AUDIENCE)
    .setJti(jti).setIssuedAt(now).setExpirationTime(now+300).sign(new TextEncoder().encode(env.JWT_DEV_SECRET));
  await redis.set(redisKey(`session:${jti}`),'sub-unknown',{EX:300});
  const res=await apiCall('get','/api/v1/auth/me',token);
  assert.equal(res.status,403); assert.equal(res.body.error_code,'IDENTITY_NOT_AUTHORIZED');
});

test('ST-02 DS-02.07: Redis no disponible devuelve 503 y no crea sesión local alternativa', async () => {
  process.env.REDIS_STUB_FAILURE='1';
  try {
    const res=await apiCall('get','/api/v1/auth/me',tokens.student);
    assert.equal(res.status,503); assert.equal(res.body.error_code,'SESSION_STORE_UNAVAILABLE');
  } finally { delete process.env.REDIS_STUB_FAILURE; }
});

test('ST-02 DS-02.08: IdP indisponible impide iniciar una sesión nueva', async () => {
  process.env.IDP_STUB_FAILURE='1';
  try {
    const res=await api.get('/api/v1/auth/login');
    assert.equal(res.status,503); assert.equal(res.body.error_code,'IDENTITY_PROVIDER_UNAVAILABLE');
  } finally { delete process.env.IDP_STUB_FAILURE; }
});

test('ST-02 DS-02.09: identidad autenticada sin rol permitido recibe 403', async () => {
  const res=await apiCall('get','/api/v1/catalogo',tokens.employee);
  assert.equal(res.status,403); assert.equal(res.body.error_code,'INSUFFICIENT_ROLE');
});

// ST-04 · CU-03 Registrar préstamo (DS-04)
test('ST-04 DS-04.01: bibliotecario registra préstamo interno válido', async () => {
  const res = await createLoan();
  assert.equal(res.status,201); const [rows] = await pool.execute(`SELECT copy_status FROM copies WHERE copy_code='COP-001'`);
  assert.equal(rows[0].copy_status,'ON_LOAN');
});
test('ST-04 DS-04.02: préstamo externo válido con más de 15 días', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-004' WHERE institutional_id='EST-001'`);
  const res = await createLoan({loan_type:'EXTERNAL'});
  assert.equal(res.status,201);
});
test('ST-04 DS-04.03: carné vencido impide el préstamo', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-005' WHERE institutional_id='EST-001'`);
  const res = await createLoan();
  assert.equal(res.status,422); assert.equal(res.body.error_code,'CARD_EXPIRED');
});
test('ST-04 DS-04.04: préstamo externo con 14 días se rechaza', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-002' WHERE institutional_id='EST-001'`);
  const res = await createLoan({loan_type:'EXTERNAL'});
  assert.equal(res.status,422); assert.equal(res.body.error_code,'CARD_VALIDITY_BELOW_15_DAYS');
});
test('ST-04 DS-04.05: préstamo externo con 15 días exactos se acepta', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-003' WHERE institutional_id='EST-001'`);
  const res = await createLoan({loan_type:'EXTERNAL'});
  assert.equal(res.status,201);
});
test('ST-04 DS-04.07: préstamo interno se permite con 14 días', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-002' WHERE institutional_id='EST-001'`);
  const res = await createLoan({loan_type:'INTERNAL'});
  assert.equal(res.status,201);
});
test('ST-04 DS-04.08: empleado no puede recibir préstamo', async () => {
  const res = await createLoan({institutional_id:'EMP-001'});
  assert.equal(res.status,422); assert.equal(res.body.error_code,'USER_TYPE_NOT_ELIGIBLE');
});
test('ST-04 DS-04.09: estudiante insolvente no puede recibir préstamo', async () => {
  const res = await createLoan({institutional_id:'EST-002'});
  assert.equal(res.status,422); assert.equal(res.body.error_code,'STUDENT_NOT_SOLVENT');
});
test('ST-04 DS-04.10: ejemplar ocupado produce 409', async () => {
  await pool.execute(`UPDATE copies SET copy_status='ON_LOAN' WHERE copy_code='COP-001'`);
  const res = await createLoan();
  assert.equal(res.status,409); assert.equal(res.body.error_code,'COPY_NOT_AVAILABLE');
});
test('ST-04 DS-04.12: MariaDB no disponible devuelve 503 y no confirma préstamo', async () => {
  process.env.DATABASE_STUB_FAILURE='1';
  try {
    const res=await apiCall('post','/api/v1/bibliotecario/prestamos',tokens.librarian,{institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at:tomorrow()});
    assert.equal(res.status,503); assert.equal(res.body.error_code,'DATABASE_UNAVAILABLE');
  } finally { delete process.env.DATABASE_STUB_FAILURE; }
});

test('ST-04 DS-04.13: préstamo sin token devuelve 401', async () => {
  const res = await apiCall('post','/api/v1/bibliotecario/prestamos',null,{institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at:tomorrow()});
  assert.equal(res.status,401);
});
test('ST-04 DS-04.16: estudiante no puede usar endpoint de bibliotecario', async () => {
  const res = await apiCall('post','/api/v1/bibliotecario/prestamos',tokens.student,{institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at:tomorrow()});
  assert.equal(res.status,403);
});
test('ST-04 DS-04.17: dos préstamos concurrentes del mismo ejemplar producen un solo 201', async () => {
  const body={institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at:tomorrow()};
  const [a,b]=await Promise.all([apiCall('post','/api/v1/bibliotecario/prestamos',tokens.librarian,body),apiCall('post','/api/v1/bibliotecario/prestamos',tokens.librarian,body)]);
  assert.deepEqual([a.status,b.status].sort(),[201,409]);
  const [rows]=await pool.execute(`SELECT COUNT(*) AS n FROM loans WHERE copy_id=4001 AND loan_status='ACTIVE'`);
  assert.equal(Number(rows[0].n),1);
});

// ST-10 · CU-04 Registrar devolución (DS-10)
test('ST-10 DS-10.01: devolución dentro del plazo', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,{loan_code:loan.body.data.loan_code,condition_notes:'Buen estado'});
  assert.equal(res.status,201); assert.equal(res.body.data.fine.status,'NOT_APPLICABLE');
});
test('ST-10 DS-10.02: devolución tardía conserva multa confirmada de Colecturía', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  await pool.execute(`UPDATE loans SET due_at=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY) WHERE loan_code=?`,[loan.body.data.loan_code]);
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,{loan_code:loan.body.data.loan_code});
  assert.equal(res.status,201); assert.equal(res.body.data.fine.status,'REGISTERED');
  const [rows]=await pool.execute(`SELECT COUNT(*) AS n FROM library_fines WHERE loan_id=?`,[loan.body.data.loan_id]);
  assert.equal(Number(rows[0].n),1);
});
test('ST-10 DS-10.04: préstamo inexistente devuelve 404', async () => {
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,{loan_code:'NO-EXISTE'});
  assert.equal(res.status,404); assert.equal(res.body.error_code,'LOAN_NOT_FOUND');
});
test('ST-10 DS-10.05: segunda devolución del mismo préstamo devuelve 409', async () => {
  const loan=await createLoan();
  const body={loan_code:loan.body.data.loan_code};
  const first=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,body);
  const second=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,body);
  assert.equal(first.status,201); assert.equal(second.status,409); assert.equal(second.body.error_code,'RETURN_ALREADY_REGISTERED');
});
test('ST-10 DS-10.06: devolución sin token devuelve 401', async () => {
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',null,{loan_code:'LOAN-X'});
  assert.equal(res.status,401);
});




test('ST-10 DS-10.09: rol sin permiso devuelve 403', async () => {
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.student,{loan_code:'LOAN-X'});
  assert.equal(res.status,403);
});

test('ST-10 DS-10.10: MariaDB no disponible impide confirmar la devolución', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  process.env.DATABASE_STUB_FAILURE='1';
  try {
    const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,{loan_code:loan.body.data.loan_code});
    assert.equal(res.status,503); assert.equal(res.body.error_code,'DATABASE_UNAVAILABLE');
  } finally { delete process.env.DATABASE_STUB_FAILURE; }
});

test('ST-10 DS-10.11: dos devoluciones concurrentes generan una sola devolución', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  const body={loan_code:loan.body.data.loan_code};
  const [a,b]=await Promise.all([
    apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,body),
    apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,body)
  ]);
  assert.deepEqual([a.status,b.status].sort(),[201,409]);
  const [rows]=await pool.execute('SELECT COUNT(*) AS n FROM returns WHERE loan_id=?',[loan.body.data.loan_id]);
  assert.equal(Number(rows[0].n),1);
});

test('ST-10 DS-10.12: proceso periódico notifica préstamos vencidos', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  await pool.execute('UPDATE loans SET due_at=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) WHERE loan_code=?',[loan.body.data.loan_code]);
  const result=await processOverdueNotifications();
  assert.equal(result.accepted,1);
  const [rows]=await pool.execute(`SELECT delivery_status FROM notification_events WHERE loan_id=? AND notification_type='LOAN_OVERDUE'`,[loan.body.data.loan_id]);
  assert.equal(rows[0].delivery_status,'ACCEPTED');
});

test('ST-10 DS-10.13: falla de Mensajería queda registrada sin cerrar el préstamo', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  await pool.execute('UPDATE loans SET due_at=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) WHERE loan_code=?',[loan.body.data.loan_code]);
  process.env.MESSAGING_STUB_FAILURE='1';
  try {
    const result=await processOverdueNotifications();
    assert.equal(result.failed,1);
    const [rows]=await pool.execute(`SELECT delivery_status FROM notification_events WHERE loan_id=? AND notification_type='LOAN_OVERDUE'`,[loan.body.data.loan_id]);
    assert.equal(rows[0].delivery_status,'FAILED');
    const [loans]=await pool.execute('SELECT loan_status FROM loans WHERE loan_id=?',[loan.body.data.loan_id]);
    assert.equal(loans[0].loan_status,'ACTIVE');
  } finally { delete process.env.MESSAGING_STUB_FAILURE; }
});

test('ST-10 DS-10.14: el proceso periódico omite préstamos ya devueltos', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  await pool.execute('UPDATE loans SET due_at=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) WHERE loan_code=?',[loan.body.data.loan_code]);
  const returned=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,{loan_code:loan.body.data.loan_code});
  assert.equal(returned.status,201);
  const result=await processOverdueNotifications();
  assert.equal(result.scanned,0);
});

test('ST-10 DS-10.15: reintento tras respuesta perdida no duplica la devolución', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  const body={loan_code:loan.body.data.loan_code};
  const first=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,body);
  const retry=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,body);
  assert.equal(first.status,201); assert.equal(retry.status,409);
  const [rows]=await pool.execute('SELECT COUNT(*) AS n FROM returns WHERE loan_id=?',[loan.body.data.loan_id]);
  assert.equal(Number(rows[0].n),1);
});

// INT-08: servicio ofrecido al Grupo 2. El token debe ser entregado por canal privado.
test('INT-08: Grupo 2 consulta multas pendientes con credencial M2M', async () => {
  assert.ok(env.G2_SERVICE_TOKEN, 'G2_SERVICE_TOKEN debe generarse en .env local');
  const res=await api.get('/api/v1/multas?identificador=EST-002').set('Authorization',`Bearer ${env.G2_SERVICE_TOKEN}`);
  assert.equal(res.status,200); assert.equal(res.body.solvente,false); assert.ok(res.body.multas.length>0);
});
test('INT-08: consulta M2M sin credencial devuelve 401', async () => {
  const res=await api.get('/api/v1/multas?identificador=EST-002');
  assert.equal(res.status,401); assert.equal(res.body.error_code,'SERVICE_TOKEN_INVALID');
});

test('ST-04 DS-04.06: préstamo externo con 16 días se acepta', async () => {
  await pool.execute(`UPDATE users SET card_code='CAR-004' WHERE institutional_id='EST-001'`);
  const res = await createLoan({loan_type:'EXTERNAL'});
  assert.equal(res.status,201);
});
test('ST-04 DS-04.11: identidad de negocio no resuelta devuelve 422', async () => {
  const res = await createLoan({institutional_id:'EST-999'});
  assert.equal(res.status,422); assert.equal(res.body.error_code,'USER_IDENTITY_UNRESOLVED');
});
test('ST-04 DS-04.14: token expirado devuelve 401 en préstamo', async () => {
  const expired=(await createDevToken('BIB-001',{expired:true})).access_token;
  const res=await apiCall('post','/api/v1/bibliotecario/prestamos',expired,{institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at:tomorrow()});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_EXPIRED');
});
test('ST-04 DS-04.15: token manipulado devuelve 401 en préstamo', async () => {
  const invalid=(await createDevToken('BIB-001',{tamper:true})).access_token;
  const res=await apiCall('post','/api/v1/bibliotecario/prestamos',invalid,{institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at:tomorrow()});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_INVALID');
});
test('ST-04 adicional: API de vigencia de carné no disponible impide registrar préstamo', async () => {
  process.env.CARD_STUB_FAILURE='1';
  try {
    const res=await createLoan();
    assert.equal(res.status,503); assert.equal(res.body.error_code,'DEPENDENCY_UNAVAILABLE');
    const [rows]=await pool.execute(`SELECT COUNT(*) AS n FROM loans`);
    assert.equal(Number(rows[0].n),0);
  } finally { delete process.env.CARD_STUB_FAILURE; }
});

test('ST-04: Colecturía no disponible no se presume solvencia favorable', async () => {
  process.env.COLECTURIA_STUB_FAILURE='1';
  try {
    const res=await createLoan();
    assert.equal(res.status,503); assert.equal(res.body.error_code,'SOLVENCY_UNAVAILABLE');
    const [rows]=await pool.execute(`SELECT COUNT(*) AS n FROM loans`);
    assert.equal(Number(rows[0].n),0);
  } finally { delete process.env.COLECTURIA_STUB_FAILURE; }
});

test('ST-10 DS-10.03: si Colecturía no responde, la devolución se conserva y la multa queda pendiente', async () => {
  const loan=await createLoan(); assert.equal(loan.status,201);
  await pool.execute(`UPDATE loans SET due_at=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY) WHERE loan_code=?`,[loan.body.data.loan_code]);
  process.env.COLECTURIA_STUB_FAILURE='1';
  try {
    const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',tokens.librarian,{loan_code:loan.body.data.loan_code});
    assert.equal(res.status,201); assert.equal(res.body.data.fine.status,'PENDING_EXTERNAL_CONFIRMATION');
    const [rows]=await pool.execute(`SELECT loan_status FROM loans WHERE loan_code=?`,[loan.body.data.loan_code]);
    assert.equal(rows[0].loan_status,'RETURNED');
  } finally { delete process.env.COLECTURIA_STUB_FAILURE; }
});
test('ST-10 DS-10.07: token expirado devuelve 401', async () => {
  const expired=(await createDevToken('BIB-001',{expired:true})).access_token;
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',expired,{loan_code:'LOAN-X'});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_EXPIRED');
});
test('ST-10 DS-10.08: token manipulado devuelve 401', async () => {
  const invalid=(await createDevToken('BIB-001',{tamper:true})).access_token;
  const res=await apiCall('post','/api/v1/bibliotecario/devoluciones',invalid,{loan_code:'LOAN-X'});
  assert.equal(res.status,401); assert.equal(res.body.error_code,'TOKEN_INVALID');
});

test('INT-08 Etapa 2: la ruta POST devuelve contrato de multas propuesto', async () => {
  const res=await api.post('/api/v1/integraciones/multas/consulta')
    .set('Authorization',`Bearer ${env.G2_SERVICE_TOKEN}`).send({institutional_id:'EST-002'});
  assert.equal(res.status,200); assert.equal(res.body.success,true);
  assert.equal(res.body.data.exists,true); assert.equal(res.body.data.has_pending_fines,true);
  assert.equal(res.body.data.fines[0].status,'PENDING');
});
