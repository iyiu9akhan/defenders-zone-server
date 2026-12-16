import { Router, type Request, type Response } from 'express';

export const healthRouter = Router();

function sendHealth(_req: Request, res: Response) {
  res.json({
    ok: true,
    message: 'Backend is running',
    time: new Date().toISOString(),
  });
}

healthRouter.get('/', sendHealth);
healthRouter.get('/hello', sendHealth);
