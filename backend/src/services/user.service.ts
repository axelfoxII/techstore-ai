import { AppError } from '../errors.js';
import type { SessionRepository } from '../repositories/session.repository.js';
import {
  EmailAlreadyExistsError,
  LastAdminProtectedError,
  UserTransactionConflictError,
  UserVersionConflictError,
  type UserRepository
} from '../repositories/user.repository.js';
import {
  isActiveAdmin,
  toUserView,
  type User,
  type UserCreateInput,
  type UserListFilters,
  type UserUpdateInput,
  type UserView
} from '../schemas/user.js';
import { hashPassword } from './password.js';
import { newUserId } from './ids.js';

export interface UserListResult {
  items: UserView[];
  count: number;
  nextCursor?: string;
}

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  async list(filters: UserListFilters): Promise<UserListResult> {
    try {
      const page = await this.users.list(filters.limit, filters.cursor);
      const items = page.items.map(toUserView);

      return {
        items,
        count: items.length,
        ...(page.nextCursor ? { nextCursor: page.nextCursor } : {})
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'Cursor inválido') {
        throw new AppError(400, 'VALIDATION_ERROR', 'El cursor no es válido.');
      }

      throw error;
    }
  }

  async getById(userId: string): Promise<UserView> {
    const user = await this.users.getByUserId(userId);

    if (!user) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un usuario con ese identificador.'
      );
    }

    return toUserView(user);
  }

  async create(input: UserCreateInput, actor: User): Promise<UserView> {
    const now = this.now().toISOString();
    const user: User = {
      email: input.email,
      userId: newUserId(),
      displayName: input.displayName,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
      createdBy: actor.userId,
      updatedBy: actor.userId,
      version: 0,
      entity: 'user'
    };

    try {
      await this.users.create(user);
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        throw new AppError(
          409,
          'CONFLICT',
          'Ya existe un usuario con ese email.'
        );
      }

      if (error instanceof UserTransactionConflictError) {
        throw new AppError(
          409,
          'CONFLICT',
          'La operación entró en conflicto; reintente.'
        );
      }

      throw error;
    }

    return toUserView(user);
  }

  async update(
    userId: string,
    input: UserUpdateInput,
    actor: User
  ): Promise<UserView> {
    const current = await this.users.getByUserId(userId);

    if (!current) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un usuario con ese identificador.'
      );
    }

    const role = input.role ?? current.role;
    const status = input.status ?? current.status;
    const displayName = input.displayName ?? current.displayName;
    const wasActiveAdmin = isActiveAdmin(current);
    const willBeActiveAdmin = role === 'ADMIN' && status === 'ACTIVE';
    const delta = (willBeActiveAdmin ? 1 : 0) - (wasActiveAdmin ? 1 : 0);
    const now = this.now().toISOString();
    const next: User = {
      ...current,
      displayName,
      role,
      status,
      updatedAt: now,
      updatedBy: actor.userId,
      version: current.version + 1
    };

    try {
      if (delta === 0) {
        await this.users.update(next, current.version);
      } else {
        await this.users.updateWithAdminCount(
          next,
          current.version,
          delta as -1 | 1
        );
      }
    } catch (error) {
      if (error instanceof LastAdminProtectedError) {
        throw new AppError(
          409,
          'CONFLICT',
          'No se puede deshabilitar ni degradar al último ADMIN activo.'
        );
      }

      if (error instanceof UserVersionConflictError) {
        throw new AppError(
          409,
          'CONFLICT',
          'El usuario fue modificado por otra operación.'
        );
      }

      if (error instanceof UserTransactionConflictError) {
        throw new AppError(
          409,
          'CONFLICT',
          'La operación entró en conflicto; reintente.'
        );
      }

      throw error;
    }

    if (status === 'DISABLED' && current.status !== 'DISABLED') {
      await this.sessions.revokeAllForUser(userId, now);
    }

    return toUserView(next);
  }

  async resetPassword(
    userId: string,
    password: string,
    actor: User
  ): Promise<void> {
    const current = await this.users.getByUserId(userId);

    if (!current) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un usuario con ese identificador.'
      );
    }

    const now = this.now().toISOString();
    const next: User = {
      ...current,
      passwordHash: await hashPassword(password),
      updatedAt: now,
      updatedBy: actor.userId,
      version: current.version + 1
    };

    try {
      await this.users.update(next, current.version);
    } catch (error) {
      if (error instanceof UserVersionConflictError) {
        throw new AppError(
          409,
          'CONFLICT',
          'El usuario fue modificado por otra operación.'
        );
      }

      if (error instanceof UserTransactionConflictError) {
        throw new AppError(
          409,
          'CONFLICT',
          'La operación entró en conflicto; reintente.'
        );
      }

      throw error;
    }

    // Un cambio de contraseña invalida las sesiones emitidas con la anterior.
    await this.sessions.revokeAllForUser(userId, now);
  }
}
