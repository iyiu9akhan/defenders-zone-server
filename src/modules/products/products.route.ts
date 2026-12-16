import { Router } from 'express';
import { getProductById, listProducts } from './products.controller.js';

export const productsRouter = Router();

productsRouter.get('/', listProducts);
productsRouter.get('/:id', getProductById);
