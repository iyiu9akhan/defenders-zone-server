import cors from 'cors';
import express from 'express';
import { healthRouter } from './modules/health/health.route.js';
import { productsRouter } from './modules/products/products.route.js';
import { env } from './platform/config/env.js';

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (e.g. curl, server-to-server) with no Origin header
      if (!origin || env.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
  })
);

app.use(express.json());

app.use('/api', healthRouter);
app.use('/api/products', productsRouter);

export default app;
