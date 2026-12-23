import type { Request, Response } from 'express';
import { productIdSchema } from '../schemas/product.js';
import {
  catalogAssignmentsQuerySchema,
  catalogCategoryCreateSchema,
  catalogCategoryDeleteSchema,
  catalogCategoryListQuerySchema,
  catalogCategoryProductsQuerySchema,
  catalogCategoryUpdateSchema,
  categorySelectionIdSchema
} from '../schemas/catalog-category.js';
import type { CatalogCategoryService } from '../services/catalog-category.service.js';

export function createAdminCategoriesController(
  service: CatalogCategoryService
) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const query = catalogCategoryListQuerySchema.parse(req.query);
      res.status(200).json(await service.list(query));
    },

    getById: async (req: Request, res: Response): Promise<void> => {
      const id = categorySelectionIdSchema.parse(req.params.id);
      res.status(200).json(await service.getById(id));
    },

    create: async (req: Request, res: Response): Promise<void> => {
      const input = catalogCategoryCreateSchema.parse(req.body);
      res.status(201).json(await service.create(input));
    },

    update: async (req: Request, res: Response): Promise<void> => {
      const id = categorySelectionIdSchema.parse(req.params.id);
      const input = catalogCategoryUpdateSchema.parse(req.body);
      res.status(200).json(await service.update(id, input));
    },

    remove: async (req: Request, res: Response): Promise<void> => {
      const id = categorySelectionIdSchema.parse(req.params.id);
      const input = catalogCategoryDeleteSchema.parse(req.body);
      await service.remove(id, input.expectedVersion);
      res.status(204).send();
    },

    listProducts: async (req: Request, res: Response): Promise<void> => {
      const id = categorySelectionIdSchema.parse(req.params.id);
      const query = catalogCategoryProductsQuerySchema.parse(req.query);
      res.status(200).json(await service.listProducts(id, query));
    },

    assignments: async (req: Request, res: Response): Promise<void> => {
      const query = catalogAssignmentsQuerySchema.parse(req.query);
      res.status(200).json(await service.getAssignments(query.productIds));
    },

    assign: async (req: Request, res: Response): Promise<void> => {
      const id = categorySelectionIdSchema.parse(req.params.id);
      const productId = productIdSchema.parse(req.params.productId);
      res.status(200).json(await service.assignProduct(productId, id));
    }
  };
}
