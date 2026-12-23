import type { Request, Response } from 'express';
import { getAuthUser } from '../middleware/auth.js';
import {
  adminProductFiltersSchema,
  productCreateSchema,
  productDeleteSchema,
  productIdSchema,
  productPurgeSchema,
  productReactivateSchema,
  productUpdateSchema
} from '../schemas/product.js';
import type { AdminProductService } from '../services/admin-product.service.js';
import type { ProductLifecycleService } from '../services/product-lifecycle.service.js';

export function createAdminProductsController(
  service: AdminProductService,
  lifecycle: ProductLifecycleService
) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const filters = adminProductFiltersSchema.parse(req.query);
      const result = await service.list(filters);
      res.status(200).json(result);
    },

    getById: async (req: Request, res: Response): Promise<void> => {
      const id = productIdSchema.parse(req.params.id);
      const product = await service.getById(id);
      res.status(200).json(product);
    },

    create: async (req: Request, res: Response): Promise<void> => {
      const input = productCreateSchema.parse(req.body);
      const actor = getAuthUser(res);
      const product = await service.create(input, actor);
      res.status(201).json(product);
    },

    update: async (req: Request, res: Response): Promise<void> => {
      const id = productIdSchema.parse(req.params.id);
      const input = productUpdateSchema.parse(req.body);
      const actor = getAuthUser(res);
      const product = await service.update(id, input, actor);
      res.status(200).json(product);
    },

    remove: async (req: Request, res: Response): Promise<void> => {
      const id = productIdSchema.parse(req.params.id);
      const input = productDeleteSchema.parse(req.body);
      const actor = getAuthUser(res);
      const product = await service.remove(id, input.expectedVersion, actor);
      res.status(200).json(product);
    },

    reactivate: async (req: Request, res: Response): Promise<void> => {
      const id = productIdSchema.parse(req.params.id);
      const input = productReactivateSchema.parse(req.body);
      const actor = getAuthUser(res);
      const product = await lifecycle.reactivate(
        id,
        input.expectedVersion,
        actor
      );
      res.status(200).json(product);
    },

    purge: async (req: Request, res: Response): Promise<void> => {
      const id = productIdSchema.parse(req.params.id);
      const input = productPurgeSchema.parse(req.body);
      const actor = getAuthUser(res);
      const result = await lifecycle.purge(
        id,
        input.expectedVersion,
        input.confirmation,
        actor
      );
      res.status(200).json(result);
    }
  };
}
