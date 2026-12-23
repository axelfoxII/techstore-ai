import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import {
  createAuthenticate,
  type SessionCookieOptions
} from '../middleware/auth.js';
import { createOriginGuard } from '../middleware/origin.js';
import type { AuthService } from '../services/auth.service.js';

export interface AuthRouterDependencies {
  authService: AuthService;
  cookieOptions: SessionCookieOptions;
  allowedOrigin: string;
}

export function createAuthRouter(
  dependencies: AuthRouterDependencies
): Router {
  const router = Router();
  const controller = createAuthController(
    dependencies.authService,
    dependencies.cookieOptions
  );
  const originGuard = createOriginGuard(dependencies.allowedOrigin);
  const authenticate = createAuthenticate(dependencies.authService);

  router.post('/login', originGuard, controller.login);
  router.post('/logout', originGuard, controller.logout);
  router.get('/me', authenticate, controller.me);

  return router;
}
