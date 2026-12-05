import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import app from './index.js';
import { initDatabase } from './db/store.js';
import { registerStudioSocket } from './socket/studioSocket.js';

const PORT = Number(process.env.PORT) || 5050;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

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
