import type { Request, Response } from 'express';
import { productFiltersSchema, productIdSchema } from '../schemas/product.js';
import type { ProductService } from '../services/product.service.js';

export function createProductsController(service: ProductService) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const filters = productFiltersSchema.parse(req.query);
      const result = await service.list(filters);
      res.status(200).json(result);
    },

    getById: async (req: Request, res: Response): Promise<void> => {
      const id = productIdSchema.parse(req.params.id);
      const product = await service.getById(id);
      res.status(200).json(product);
    }
  };
}
