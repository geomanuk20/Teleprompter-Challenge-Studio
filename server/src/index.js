import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { initDatabase, getDbMode } from './db/store.js';
import scriptsRouter from './routes/scripts.js';
import candidatesRouter from './routes/candidates.js';
import evaluationsRouter from './routes/evaluations.js';
import controlRouter from './routes/control.js';

const PORT = Number(process.env.PORT) || 5050;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(
  '/uploads',
  express.static(
    process.env.VERCEL ? '/tmp/teleprompter-uploads' : path.resolve(process.cwd(), 'uploads')
  )
);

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

if (!process.env.VERCEL) {
  Promise.all([
    import('http'),
    import('socket.io'),
    import('./socket/studioSocket.js'),
    initDatabase(process.env.MONGODB_URI),
  ]).then(([httpMod, ioMod, socketMod]) => {
    const server = httpMod.default.createServer(app);
    const io = new ioMod.Server(server, {
      cors: {
        origin: [CLIENT_ORIGIN, 'http://127.0.0.1:5173'],
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
      },
    });
    socketMod.registerStudioSocket(io);
    server.listen(PORT, () => {
      console.log(`[Server] Teleprompter Challenge API + Socket.IO running on http://localhost:${PORT}`);
    });
  });
}

export default app;
