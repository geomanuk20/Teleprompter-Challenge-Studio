import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { initDatabase, getDbMode } from './db/store.js';
import scriptsRouter from './routes/scripts.js';
import candidatesRouter from './routes/candidates.js';
import evaluationsRouter from './routes/evaluations.js';
import { registerStudioSocket } from './socket/studioSocket.js';

const PORT = Number(process.env.PORT) || 5050;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: [CLIENT_ORIGIN, 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbMode: getDbMode(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/scripts', scriptsRouter);
app.use('/api/candidates', candidatesRouter);
app.use('/api/evaluations', evaluationsRouter);

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

registerStudioSocket(io);

async function start() {
  await initDatabase(process.env.MONGODB_URI);
  server.listen(PORT, () => {
    console.log(`[Server] Teleprompter Challenge API + Socket.IO running on http://localhost:${PORT}`);
  });
}

start();
