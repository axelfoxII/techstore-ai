import type { Request, Response } from 'express';
import { getAuthUser } from '../middleware/auth.js';
import { imageIdSchema, productIdSchema } from '../schemas/product.js';
import type { ProductImageService } from '../services/product-image.service.js';

export function createProductImagesController(service: ProductImageService) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const productId = productIdSchema.parse(req.params.id);
      const result = await service.list(productId);
      res.status(200).json(result);
    },

    upload: async (req: Request, res: Response): Promise<void> => {
      const productId = productIdSchema.parse(req.params.id);
      const actor = getAuthUser(res);
      const result = await service.upload(productId, req.file?.buffer, actor);
      res.status(201).json(result);
    },

    setPrimary: async (req: Request, res: Response): Promise<void> => {
      const productId = productIdSchema.parse(req.params.id);
      const imageId = imageIdSchema.parse(req.params.imageId);
      const actor = getAuthUser(res);
      const result = await service.setPrimary(productId, imageId, actor);
      res.status(200).json(result);
    },

    replace: async (req: Request, res: Response): Promise<void> => {
      const productId = productIdSchema.parse(req.params.id);
      const imageId = imageIdSchema.parse(req.params.imageId);
      const actor = getAuthUser(res);
      const result = await service.replace(
        productId,
        imageId,
        req.file?.buffer,
        actor
      );
      res.status(200).json(result);
    },

    remove: async (req: Request, res: Response): Promise<void> => {
      const productId = productIdSchema.parse(req.params.id);
      const imageId = imageIdSchema.parse(req.params.imageId);
      const actor = getAuthUser(res);
      const result = await service.remove(productId, imageId, actor);
      res.status(200).json(result);
    }
  };
}
