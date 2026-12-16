import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { connectMongo } from '../../platform/db/mongo.js';
import { ProductModel } from './products.model.js';

export async function listProducts(_req: Request, res: Response) {
  try {
    await connectMongo();
    const products = await ProductModel.find().sort({ createdAt: -1 }).lean();
    res.json({ ok: true, data: products });
  } catch (error) {
    console.error('Failed to list products:', error);
    res.status(500).json({ ok: false, message: 'Failed to load products' });
  }
}

export async function getProductById(req: Request, res: Response) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ ok: false, message: 'Invalid product id' });
    return;
  }

  try {
    await connectMongo();
    const product = await ProductModel.findById(id).lean();
    if (!product) {
      res.status(404).json({ ok: false, message: 'Product not found' });
      return;
    }
    res.json({ ok: true, data: product });
  } catch (error) {
    console.error('Failed to fetch product:', error);
    res.status(500).json({ ok: false, message: 'Failed to load product' });
  }
}
