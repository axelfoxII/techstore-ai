import type { Request, Response } from 'express';
import { getAuthUser } from '../middleware/auth.js';
import {
  passwordResetSchema,
  userCreateSchema,
  userIdSchema,
  userListFiltersSchema,
  userUpdateSchema
} from '../schemas/user.js';
import type { UserService } from '../services/user.service.js';

export function createUsersController(userService: UserService) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const filters = userListFiltersSchema.parse(req.query);
      const result = await userService.list(filters);
      res.status(200).json(result);
    },

    create: async (req: Request, res: Response): Promise<void> => {
      const input = userCreateSchema.parse(req.body);
      const actor = getAuthUser(res);
      const user = await userService.create(input, actor);
      res.status(201).json({ user });
    },

    getById: async (req: Request, res: Response): Promise<void> => {
      const userId = userIdSchema.parse(req.params.userId);
      const user = await userService.getById(userId);
      res.status(200).json({ user });
    },

    update: async (req: Request, res: Response): Promise<void> => {
      const userId = userIdSchema.parse(req.params.userId);
      const input = userUpdateSchema.parse(req.body);
      const actor = getAuthUser(res);
      const user = await userService.update(userId, input, actor);
      res.status(200).json({ user });
    },

    resetPassword: async (req: Request, res: Response): Promise<void> => {
      const userId = userIdSchema.parse(req.params.userId);
      const input = passwordResetSchema.parse(req.body);
      const actor = getAuthUser(res);
      await userService.resetPassword(userId, input.password, actor);
      res.status(204).end();
    }
  };
}
