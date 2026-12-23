import { Router } from 'express';
import { createUsersController } from '../controllers/users.controller.js';
import { authorize, createAuthenticate } from '../middleware/auth.js';
import { createOriginGuard } from '../middleware/origin.js';
import type { AuthService } from '../services/auth.service.js';
import type { UserService } from '../services/user.service.js';

export interface AdminUsersRouterDependencies {
  authService: AuthService;
  userService: UserService;
  allowedOrigin: string;
}

export function createAdminUsersRouter(
  dependencies: AdminUsersRouterDependencies
): Router {
  const router = Router();
  const controller = createUsersController(dependencies.userService);

  router.use(createOriginGuard(dependencies.allowedOrigin));
  router.use(createAuthenticate(dependencies.authService));
  router.use(authorize('ADMIN'));

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:userId', controller.getById);
  router.patch('/:userId', controller.update);
  router.post('/:userId/password', controller.resetPassword);

  return router;
}
