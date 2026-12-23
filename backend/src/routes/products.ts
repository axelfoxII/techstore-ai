import { Router } from 'express';
import { createProductsController } from '../controllers/products.controller.js';
import type { ProductService } from '../services/product.service.js';

export function createProductsRouter(service: ProductService): Router {
  const router = Router();
  const controller = createProductsController(service);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);

  return router;
}
