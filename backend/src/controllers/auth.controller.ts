import type { Request, Response } from 'express';
import {
  clearSessionCookie,
  getAuthUser,
  getSessionId,
  setSessionCookie,
  type SessionCookieOptions
} from '../middleware/auth.js';
import { loginSchema, toUserView } from '../schemas/user.js';
import type { AuthService, LoginContext } from '../services/auth.service.js';

export function createAuthController(
  authService: AuthService,
  cookieOptions: SessionCookieOptions
) {
  return {
    login: async (req: Request, res: Response): Promise<void> => {
      const input = loginSchema.parse(req.body);
      const userAgent = req.get('user-agent');
      const context: LoginContext = {
        ...(req.ip ? { ip: req.ip } : {}),
        ...(userAgent ? { userAgent } : {})
      };

      const result = await authService.login(
        input.email,
        input.password,
        context
      );

      setSessionCookie(res, result.sessionId, cookieOptions);
      res.status(200).json({ user: toUserView(result.user) });
    },

    logout: async (req: Request, res: Response): Promise<void> => {
      await authService.logout(getSessionId(req));
      clearSessionCookie(res, cookieOptions);
      res.status(204).end();
    },

    me: async (_req: Request, res: Response): Promise<void> => {
      res.status(200).json({ user: toUserView(getAuthUser(res)) });
    }
  };
}
