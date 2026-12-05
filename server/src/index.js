import express from 'express';
import cors from 'cors';
import { initDatabase, getDbMode } from './db/store.js';
import scriptsRouter from './routes/scripts.js';
import candidatesRouter from './routes/candidates.js';
import evaluationsRouter from './routes/evaluations.js';
import controlRouter from './routes/control.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Ensure database is initialized on serverless environments (Vercel)
app.use(async (_req, _res, next) => {
  try {
    await initDatabase(process.env.MONGODB_URI);
    next();
  } catch (err) {
    next(err);
  }
});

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
app.use(['/api/control', '/control'], controlRouter);

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

export default app;
