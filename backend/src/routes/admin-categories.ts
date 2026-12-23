import { Router } from 'express';
import { createAdminCategoriesController } from '../controllers/admin-categories.controller.js';
import { authorize, createAuthenticate } from '../middleware/auth.js';
import { createOriginGuard } from '../middleware/origin.js';
import type { AuthService } from '../services/auth.service.js';
import type { CatalogCategoryService } from '../services/catalog-category.service.js';

export interface AdminCategoriesRouterDependencies {
  authService: AuthService;
  catalogCategoryService: CatalogCategoryService;
  allowedOrigin: string;
}

export function createAdminCategoriesRouter(
  dependencies: AdminCategoriesRouterDependencies
): Router {
  const router = Router();
  const controller = createAdminCategoriesController(
    dependencies.catalogCategoryService
  );

  router.use(createOriginGuard(dependencies.allowedOrigin));
  router.use(createAuthenticate(dependencies.authService));
  router.use(authorize('ADMIN'));

  router.get('/', controller.list);
  router.get('/assignments', controller.assignments);
  router.post('/', controller.create);
  router.get('/:id', controller.getById);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);
  router.get('/:id/products', controller.listProducts);
  router.put('/:id/products/:productId', controller.assign);

  return router;
}
