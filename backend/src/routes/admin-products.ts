import { Router } from 'express';
import multer from 'multer';
import { createAdminProductsController } from '../controllers/admin-products.controller.js';
import { createProductImagesController } from '../controllers/product-images.controller.js';
import { authorize, createAuthenticate } from '../middleware/auth.js';
import { createOriginGuard } from '../middleware/origin.js';
import type { AdminProductService } from '../services/admin-product.service.js';
import type { AuthService } from '../services/auth.service.js';
import { MAX_IMAGE_BYTES } from '../services/image-validation.js';
import type { ProductImageService } from '../services/product-image.service.js';
import type { ProductLifecycleService } from '../services/product-lifecycle.service.js';

export interface AdminProductsRouterDependencies {
  authService: AuthService;
  adminProductService: AdminProductService;
  productLifecycleService: ProductLifecycleService;
  productImageService: ProductImageService;
  allowedOrigin: string;
}

export function createAdminProductsRouter(
  dependencies: AdminProductsRouterDependencies
): Router {
  const router = Router();
  const productController = createAdminProductsController(
    dependencies.adminProductService,
    dependencies.productLifecycleService
  );
  const controller = createProductImagesController(
    dependencies.productImageService
  );
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_IMAGE_BYTES,
      files: 1
    }
  });

  router.use(createOriginGuard(dependencies.allowedOrigin));
  router.use(createAuthenticate(dependencies.authService));
  router.use(authorize('ADMIN'));

  router.get('/', productController.list);
  router.post('/', productController.create);
  router.get('/:id', productController.getById);
  router.patch('/:id', productController.update);
  router.delete('/:id', productController.remove);
  router.post('/:id/reactivate', productController.reactivate);
  router.delete('/:id/permanent', productController.purge);

  router.get('/:id/images', controller.list);
  router.post('/:id/images', upload.single('image'), controller.upload);
  router.put('/:id/images/:imageId', upload.single('image'), controller.replace);
  router.patch('/:id/images/:imageId/primary', controller.setPrimary);
  router.delete('/:id/images/:imageId', controller.remove);

  return router;
}
