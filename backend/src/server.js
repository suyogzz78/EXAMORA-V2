import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { redis } from './config/redis.js';
import { initSocket } from './socket.js';
import authRoutes from './routes/auth.routes.js';
import examRoutes from './routes/exam.routes.js';
import userRoutes from './routes/user.routes.js';
import sessionRoutes from './routes/session.routes.js';
import proctoringRoutes from './routes/proctoring.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { seedAdmin } from '../seeder/admin.seeder.js';

for (const key of ['MONGODB_URI', 'JWT_SECRET', 'REDIS_URL', 'ML_INTERNAL_TOKEN']) {
  if (!process.env[key]) throw new Error(`Missing required env var ${key}`);
}
if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

await connectDB();
await redis.connect();
await seedAdmin();

const corsOrigin = (process.env.CLIENT_URL || 'http://localhost:5173').split(',');
// Many students share one campus NAT IP, so key per account where we can.
const limiter = (prefix, windowMs, limit, keyGenerator) =>
  rateLimit({ windowMs, limit, keyGenerator, store: new RedisStore({ prefix: `rl:${prefix}:`, sendCommand: (...args) => redis.sendCommand(args) }) });

const app = express();
app.set('trust proxy', 1); // behind nginx in production

app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '3mb' })); // up to 5 JPEG frames for enrollment

app.use('/api/auth/login', limiter('login', 15 * 60 * 1000, 10, (req) => `${req.ip}:${String(req.body?.email).toLowerCase()}`));
app.use('/api/auth/register', limiter('register', 60 * 60 * 1000, 200));
// Proctoring frames come every ~5s per student; this only stops abuse.
app.use('/api/proctoring', limiter('proctor', 60 * 1000, 120, (req) => req.headers.authorization || req.ip));

app.use('/api/auth', authRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/users', userRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/proctoring', proctoringRoutes);

app.get('/api/health', (req, res) => {
  const ok = mongoose.connection.readyState === 1 && redis.isReady;
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded' });
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
await initSocket(server, corsOrigin);
server.listen(PORT, () => console.log(`API listening on ${PORT}`));

const shutdown = () => server.close(() => Promise.allSettled([mongoose.disconnect(), redis.quit()]).then(() => process.exit(0)));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
