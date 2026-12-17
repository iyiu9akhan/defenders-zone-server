import 'dotenv/config';
import compression from 'compression';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { getDb } from './config/db.js';
import { orderRouter } from './order.route.js';
import { productRouter } from './product.route.js';

const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (corsOrigins.includes('*')) {
  throw new Error('CORS_ORIGIN must not contain wildcard "*"');
}

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (e.g. curl, server-to-server) with no Origin header
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
  }),
);

app.use(compression());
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
