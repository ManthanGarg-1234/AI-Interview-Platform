/**
 * app.js — Pure Express application (no server.listen here)
 */

import 'express-async-errors';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import compression from 'compression';

const crypto = require('crypto');

const { isDBReady } = require('./config/db');
const { isReady: isRedisReady, isRedisEnabled, isRedisRequired } = require('./config/redis');
const { getAiMetrics } = require('./services/aiClient');
const { recordRequest, getRequestMetrics } = require('./services/observability.service');
const errorHandler = require('./middleware/errorHandler');
const { validateOrigin, requireCsrf } = require('./middleware/csrf.middleware');

// Route Imports
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const resumeRoutes = require('./routes/resume.routes');
const interviewRoutes = require('./routes/interview.routes');
const sessionRoutes = require('./routes/session.routes');
const adminRoutes = require('./routes/admin.routes');
const practiceRoutes = require('./routes/practice.routes');
const gamificationRoutes = require('./routes/gamification.routes');
const jobApplicationRoutes = require('./routes/jobApplication.routes');
const phase3Routes = require('./routes/phase3.routes');

const app = express();

const trustProxyHops = process.env.TRUST_PROXY_HOPS === undefined
  ? (process.env.NODE_ENV === 'production' ? 1 : 0)
  : Number(process.env.TRUST_PROXY_HOPS);

if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.');
}

app.set('trust proxy', trustProxyHops);

// ─── Correlation ID ───────────────────────────────────────────────
app.use((req, res, next) => {
  const incomingId = req.headers['x-request-id'];
  const requestId = typeof incomingId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingId)
    ? incomingId
    : crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
});

app.use((req, res, next) => {
  const startedAt = process.hrtime.bigint();
  res.once('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    recordRequest({ statusCode: res.statusCode, durationMs: Math.round(durationMs) });
  });
  next();
});

// ─── Security Headers ─────────────────────────────────────────────
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

// ─── Gzip Compression ─────────────────────────────────────────────
app.use(
  compression({
    threshold: parseInt(process.env.COMPRESSION_THRESHOLD_BYTES ?? '', 10) || 1024,
    level: parseInt(process.env.COMPRESSION_LEVEL ?? '', 10) || 6,
    filter(req, res) {
      if (req.headers['x-no-compression']) return false;
      return compression.filter(req, res);
    },
  }),
);

// ─── CORS ─────────────────────────────────────────────────────────
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const allowed = (process.env.CLIENT_URL || 'http://localhost:5173')
        .split(',')
        .map((value) => value.trim().replace(/\/$/, ''));
      callback(null, allowed.includes(origin.replace(/\/$/, '')));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Origin', 'Accept', 'X-Request-Id'],
  }),
);

app.use(validateOrigin);
app.use(requireCsrf);

// ─── Rate Limiting ─────────────────────────────────────────────────
app.use(
  '/api/',
  rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '', 10) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX ?? '', 10) || 100,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path.startsWith('/health'),
    message: {
      success: false,
      message: 'Too many requests. Please try again later.',
    },
  }),
);

// ─── Body Parsers ──────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// ─── HTTP Request Logger ───────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  morgan.token('safe-path', (req) => req.url?.split('?')[0] || '/');
  morgan.token('req-id', (req) => req.id || '-');
  app.use(
    morgan(
      process.env.NODE_ENV === 'production'
        ? ':req-id :method :safe-path :status :response-time ms'
        : 'dev',
    ),
  );
}

// ─── Health & Readiness Endpoints ──────────────────────────────────
const buildReadinessPayload = () => {
  const dbReady = isDBReady();
  const redisEnabled = isRedisEnabled();
  const redisRequired = isRedisRequired();
  const redisReady = isRedisReady();
  const ready = dbReady && (!redisRequired || redisReady);

  return {
    ready,
    payload: {
      success: ready,
      status: ready ? 'ready' : 'not_ready',
      services: {
        database: dbReady ? 'connected' : 'disconnected',
        redis: !redisEnabled ? 'disabled' : redisReady ? 'connected' : 'disconnected',
        aiProvider: getAiMetrics().configured ? 'configured' : 'unconfigured',
      },
      observability: getRequestMetrics(),
      timestamp: new Date().toISOString(),
    },
  };
};

app.get('/api/health/live', (_req, res) =>
  res.status(200).json({
    success: true,
    status: 'alive',
    timestamp: new Date().toISOString(),
  }),
);

app.get('/api/health/ready', (_req, res) => {
  const { ready, payload } = buildReadinessPayload();
  return res.status(ready ? 200 : 503).json(payload);
});

app.get('/api/health', (_req, res) => {
  const { ready, payload } = buildReadinessPayload();
  return res.status(ready ? 200 : 503).json({
    ...payload,
    message: ready ? 'OK' : 'Service dependencies are not ready.',
  });
});

// ─── API Routes ────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/practice', practiceRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/applications', jobApplicationRoutes);
app.use('/api/review-queue', require('./routes/spacedRepetition.routes'));
app.use('/api/reports', require('./routes/shareReport.routes'));
app.use('/api/communication', require('./routes/communicationRound.routes'));
app.use('/api/negotiation', require('./routes/salaryNegotiation.routes'));
app.use('/api/career-intelligence', require('./routes/careerIntelligence.routes'));
app.use('/api/copilot', require('./routes/copilot.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));
app.use('/api/assessments', require('./routes/assessment.routes'));
app.use('/api/support', require('./routes/support.routes'));
app.use('/api/phase3', phase3Routes);

// ─── 404 Catch-all ────────────────────────────────────────────────
app.use('*', (req, res) =>
  res.status(404).json({
    success: false,
    requestId: req.id,
    message: 'The requested resource was not found.',
  }),
);

// ─── Global Error Handler (must be last) ──────────────────────────
app.use(errorHandler);

module.exports = app;
