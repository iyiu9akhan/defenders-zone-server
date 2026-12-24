import 'dotenv/config';
import compression from 'compression';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { getDb } from './config/db.js';
import { orderRouter } from './order.route.js';
import { productRouter } from './product.route.js';
import { telemetryRouter } from './telemetry.route.js';

const corsOriginEnv = process.env.CORS_ORIGIN?.trim();

// In production, require CORS_ORIGIN explicitly instead of silently falling back to localhost
if (process.env.NODE_ENV === 'production' && !corsOriginEnv) {
  throw new Error('CORS_ORIGIN is required in production');
}

// Trim entries and strip trailing slashes so "https://site.com/" matches the browser's Origin header
const corsOrigins = (corsOriginEnv || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (corsOrigins.length === 0) {
  throw new Error('CORS_ORIGIN must contain at least one origin');
}

if (corsOrigins.includes('*')) {
  throw new Error('CORS_ORIGIN must not contain wildcard "*"');
}

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (e.g. curl, server-to-server) with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      // Normalize the incoming Origin the same way as the configured entries
      const normalizedOrigin = origin.trim().replace(/\/+$/, '');
      callback(null, corsOrigins.includes(normalizedOrigin));
    },
  }),
);

app.use(compression());

// Telemetry is mounted before the global JSON parser because it has its own
// smaller body limit and an error handler for malformed or oversized payloads.
app.use('/telemetry', telemetryRouter);

app.use(express.json());

app.get('/', (_req: Request, res: Response) => {
  res.send('Server is running');
});

app.get('/api/hello', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    message: 'Backend is running',
    time: new Date().toISOString(),
  });
});

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await (await getDb()).command({ ping: 1 });
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false });
  }
});

app.use('/products', productRouter);
app.use('/orders', orderRouter);

export default app;
