import express from 'express';
import cors from 'cors';
import path from 'path';
import { getDbMode } from './db/store.js';
import scriptsRouter from './routes/scripts.js';
import candidatesRouter from './routes/candidates.js';
import evaluationsRouter from './routes/evaluations.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(
    '/uploads',
    express.static(
      process.env.VERCEL ? '/tmp/teleprompter-uploads' : path.resolve(process.cwd(), 'uploads')
    )
  );

  app.get(['/api/health', '/health'], (_req, res) => {
    res.json({
      ok: true,
      dbMode: getDbMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use(['/api/scripts', '/scripts'], scriptsRouter);
  app.use(['/api/candidates', '/candidates'], candidatesRouter);
  app.use(['/api/evaluations', '/evaluations'], evaluationsRouter);

  app.use((err, _req, res, _next) => {
    console.error('[Server Error]', err);
    res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
  });

  return app;
}
