import 'dotenv/config';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { initDatabase } from './db/store.js';
import { createApp } from './app.js';
import { registerStudioSocket } from './socket/studioSocket.js';

const PORT = Number(process.env.PORT) || 5050;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = createApp();

// Ensure database is initialized on serverless environments (Vercel)
app.use(async (_req, _res, next) => {
  try {
    await initDatabase(process.env.MONGODB_URI);
    next();
  } catch (err) {
    next(err);
  }
});

if (!process.env.VERCEL) {
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: [CLIENT_ORIGIN, 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
  });
  registerStudioSocket(io);

  initDatabase(process.env.MONGODB_URI).then(() => {
    server.listen(PORT, () => {
      console.log(`[Server] Teleprompter Challenge API + Socket.IO running on http://localhost:${PORT}`);
    });
  });
}

export default app;
