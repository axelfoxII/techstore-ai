import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors.js';
import type { AuthService } from '../services/auth.service.js';
import type { User, UserRole } from '../schemas/user.js';

export const SESSION_COOKIE = 'ts_session';

export interface SessionCookieOptions {
  secure: boolean;
  ttlMs: number;
}

interface LocalsWithUser {
  authUser?: User;
}

export function getSessionId(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, string> | undefined;
  return cookies?.[SESSION_COOKIE];
}

export function setSessionCookie(
  res: Response,
  sessionId: string,
  options: SessionCookieOptions
): void {
  res.cookie(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: options.secure,
    path: '/',
    maxAge: options.ttlMs
  });
}

export function clearSessionCookie(
  res: Response,
  options: SessionCookieOptions
): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: options.secure,
    path: '/'
  });
}

export function getAuthUser(res: Response): User {
  const user = (res.locals as LocalsWithUser).authUser;

  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Sesión requerida.');
  }

  return user;
}

export function createAuthenticate(authService: AuthService) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = await authService.authenticate(getSessionId(req));
      (res.locals as LocalsWithUser).authUser = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function authorize(...roles: UserRole[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = getAuthUser(res);

      if (!roles.includes(user.role)) {
        next(
          new AppError(
            403,
            'FORBIDDEN',
            'No tiene permisos para esta operación.'
          )
        );
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
