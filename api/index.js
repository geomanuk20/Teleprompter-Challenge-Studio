import { createApp } from '../server/src/app.js';
import { initDatabase } from '../server/src/db/store.js';

const app = createApp();

export default async function handler(req, res) {
  await initDatabase(process.env.MONGODB_URI);
  return app(req, res);
}
