import 'dotenv/config';
import app from './app.js';
import { getDb } from './config/db.js';

const rawPort = process.env.PORT;
const port = rawPort ? Number(rawPort) : 5000;

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function start() {
  // Connect to MongoDB first (local dev). On Vercel, routes call getDb() instead.
  await getDb();
  console.log('MongoDB connected');

  app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});