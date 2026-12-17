import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkDbHealth } from './db/pool.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.routes.js';
import { aiRouter } from './routes/ai.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { challengesRouter } from './routes/challenges.routes.js';
import { coursesRouter } from './routes/courses.routes.js';
import { materialsRouter } from './routes/materials.routes.js';
import { progressRouter } from './routes/progress.routes.js';
import { quizzesRouter } from './routes/quizzes.routes.js';
import { studyPlanRouter } from './routes/studyPlan.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginEmbedderPolicy: false,
    })
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS policy'));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  if (env.NODE_ENV !== 'test') {
    const apiLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 600,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please slow down and try again shortly.' },
    });
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 25,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many authentication attempts. Please wait 15 minutes before retrying.' },
    });
    app.use('/api', apiLimiter);
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
  }

  app.get('/api/health', async (_req, res) => {
    try {
      const db = await checkDbHealth();
      res.json({
        status: 'ok',
        service: 'studyflow-api',
        aiProvider: env.GEMINI_API_KEY ? 'gemini' : 'extractive-fallback',
        aiModel: env.GEMINI_API_KEY ? env.GEMINI_MODEL : 'local-academic-nlp-v1',
        database: db,
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({ status: 'degraded', database: { ok: false } });
    }
  });

  app.get('/api/docs', (_req, res) => {
    res.json(openApiSpec);
  });

  app.use('/api/auth', authRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/courses', studyPlanRouter);
  app.use('/api/materials', materialsRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/quizzes', quizzesRouter);
  app.use('/api/progress', progressRouter);
  app.use('/api/challenges', challengesRouter);
  app.use('/api/admin', adminRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}
