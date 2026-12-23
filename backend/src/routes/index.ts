import { Router } from 'express';
import { createAdminCategoriesRouter } from './admin-categories.js';
import { createAdminProductsRouter } from './admin-products.js';
import { createAdminUsersRouter } from './admin-users.js';
import { createAuthRouter } from './auth.js';
import { createChatRouter } from './chat.js';
import { createHealthRouter } from './health.js';
import { createProductsRouter } from './products.js';
import type { SessionCookieOptions } from '../middleware/auth.js';
import type { AdminProductService } from '../services/admin-product.service.js';
import type { AuthService } from '../services/auth.service.js';
import type { CatalogCategoryService } from '../services/catalog-category.service.js';
import type { ChatService } from '../services/chat.service.js';
import type { HealthCheck } from '../services/health.service.js';
import type { ProductImageService } from '../services/product-image.service.js';
import type { ProductLifecycleService } from '../services/product-lifecycle.service.js';
import type { ProductService } from '../services/product.service.js';
import type { UserService } from '../services/user.service.js';

export interface ApiRouterDependencies {
  productService: ProductService;
  adminProductService: AdminProductService;
  catalogCategoryService: CatalogCategoryService;
  productLifecycleService: ProductLifecycleService;
  productImageService: ProductImageService;
  chatService: ChatService;
  healthCheck: HealthCheck;
  authService: AuthService;
  userService: UserService;
  cookieOptions: SessionCookieOptions;
  allowedOrigin: string;
}

export function createApiRouter(dependencies: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/health', createHealthRouter(dependencies.healthCheck));
  router.use('/products', createProductsRouter(dependencies.productService));
  router.use('/chat', createChatRouter(dependencies.chatService));
  router.use(
    '/auth',
    createAuthRouter({
      authService: dependencies.authService,
      cookieOptions: dependencies.cookieOptions,
      allowedOrigin: dependencies.allowedOrigin
    })
  );
  router.use(
    '/admin/products',
    createAdminProductsRouter({
      authService: dependencies.authService,
      adminProductService: dependencies.adminProductService,
      productLifecycleService: dependencies.productLifecycleService,
      productImageService: dependencies.productImageService,
      allowedOrigin: dependencies.allowedOrigin
    })
  );
  router.use(
    '/admin/categories',
    createAdminCategoriesRouter({
      authService: dependencies.authService,
      catalogCategoryService: dependencies.catalogCategoryService,
      allowedOrigin: dependencies.allowedOrigin
    })
  );
  router.use(
    '/admin/users',
    createAdminUsersRouter({
      authService: dependencies.authService,
      userService: dependencies.userService,
      allowedOrigin: dependencies.allowedOrigin
    })
  );

  return router;
}
