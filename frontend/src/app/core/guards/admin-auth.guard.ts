import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AdminAuthService } from '../services/admin-auth.service';

/**
 * Exige sesión con rol ADMIN. Si no hay sesión, redirige al formulario de
 * acceso conservando la URL solicitada.
 */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);

  const authenticated = await auth.ensureSession();

  if (authenticated && auth.isAdmin()) {
    return true;
  }

  return router.createUrlTree(['/admin/login'], {
    queryParams: { returnUrl: state.url }
  });
};
