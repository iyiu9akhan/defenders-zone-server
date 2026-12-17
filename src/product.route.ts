import { Router, type Request, type Response } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from './config/db.js';

export const productRouter = Router();

const PUBLIC_CACHE_HEADER = 'public, s-maxage=300, stale-while-revalidate=86400';

// GET /products -> return all products from the products collection
productRouter.get('/', async (req: Request, res: Response) => {
  try {
    const db = await getDb();
    const products = await db.collection('products').find().toArray();
    res.set('Cache-Control', PUBLIC_CACHE_HEADER);
    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Failed to load products' });
  }
});

// GET /products/slug/:slug -> return one product matching the URL slug (used by the client product page)
productRouter.get('/slug/:slug', async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug).trim();
    const db = await getDb();
    const product = await db.collection('products').findOne({ slug });

    if (!product) {
      return res.status(404).json({ ok: false, message: 'Product not found' });
    }

    res.set('Cache-Control', PUBLIC_CACHE_HEADER);
    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Failed to load product' });
  }
});

// GET /products/:id -> return one product by MongoDB ObjectId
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

    res.set('Cache-Control', PUBLIC_CACHE_HEADER);
    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Failed to load product' });
  }
});
