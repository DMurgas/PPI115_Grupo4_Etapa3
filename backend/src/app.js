import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { env, corsOrigins } from './config/env.js';
import { databaseHealth } from './config/db.js';
import { redisHealth } from './config/redis.js';
import { requestContext } from './middleware/request.js';
import { errorHandler, AppError } from './utils/errors.js';
import { authRouter } from './routes/auth.routes.js';
import { catalogRouter } from './routes/catalog.routes.js';
import { reservationRouter } from './routes/reservation.routes.js';
import { staffRouter } from './routes/staff.routes.js';
import { integrationRouter } from './routes/integration.routes.js';
import { directorRouter } from './routes/director.routes.js';
import { cardRouter } from './routes/card.routes.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(requestContext);
app.use(helmet({ contentSecurityPolicy:false, crossOriginEmbedderPolicy:false }));
app.use(cors({ origin(origin, cb) {
  if (!origin || corsOrigins.includes(origin)) return cb(null, true);
  return cb(new Error('Origen CORS no permitido.'));
}, credentials:false, methods:['GET','POST','OPTIONS'], allowedHeaders:['Authorization','Content-Type','X-Request-ID','Idempotency-Key'] }));
app.use(compression());
app.use(express.json({ limit:'64kb' }));
app.use(rateLimit({ windowMs:env.RATE_LIMIT_WINDOW_MS, limit:env.RATE_LIMIT_MAX, standardHeaders:'draft-7', legacyHeaders:false, handler:(req,res) => res.status(429).json({ error_code:'RATE_LIMIT_EXCEEDED', mensaje:'Demasiadas solicitudes. Intente nuevamente.', detalle:null }) }));

app.get('/api/v1/health', async (req,res,next) => {
  try {
    const [db, redis] = await Promise.allSettled([databaseHealth(), redisHealth()]);
    const database = db.status === 'fulfilled';
    const sessionStore = redis.status === 'fulfilled';
    const status = database && sessionStore ? 'ok' : 'degraded';
    res.status(status === 'ok' ? 200 : 503).json({ status, node_id:env.NODE_ID, database, session_store:sessionStore, timestamp:new Date().toISOString() });
  } catch (err) { next(err); }
});
app.get('/api/v1/health/live', (req,res) => res.json({ status:'alive', node_id:env.NODE_ID }));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/catalogo', catalogRouter);
app.use('/api/v1/reservas', reservationRouter);
app.use('/api/v1/bibliotecario', staffRouter);
app.use('/api/v1/direccion', directorRouter);
app.use('/api/v1/carnet', cardRouter);
app.use('/api/v1', integrationRouter);

app.use((req,res,next) => next(new AppError(404, 'RESOURCE_NOT_FOUND', 'La ruta solicitada no existe.')));
app.use(errorHandler);
