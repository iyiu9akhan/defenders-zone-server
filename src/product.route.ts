import { Router, type Request, type Response } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from './config/db.js';

export const productRouter = Router();

// GET /products  -> all products
productRouter.get('/', async (req: Request, res: Response) => {
  try {
    const db = await getDb();
    const products = await db.collection('products').find().toArray();
    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Failed to load products' });
  }
});

// GET /products/:id  -> single product
productRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, message: 'Invalid product id' });
    }

    const db = await getDb();
    const product = await db.collection('products').findOne({ _id: new ObjectId(id) });

    if (!product) {
      return res.status(404).json({ ok: false, message: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Failed to load product' });
  }
});