import type {
  SessionRepository
} from '../src/repositories/session.repository.js';
import {
  EmailAlreadyExistsError,
  LastAdminProtectedError,
  UserVersionConflictError,
  type UserPage,
  type UserReadOptions,
  type UserRepository
} from '../src/repositories/user.repository.js';
import { isActiveAdmin, type User } from '../src/schemas/user.js';
import type { Session } from '../src/schemas/session.js';

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, User>();
  private readonly byUserId = new Map<string, string>();
  private activeAdmins = 0;

  constructor(seed: User[] = []) {
    for (const user of seed) {
      this.users.set(user.email, clone(user));
      this.byUserId.set(user.userId, user.email);

      if (isActiveAdmin(user)) {
        this.activeAdmins += 1;
      }
    }
  }

  async getByEmail(
    email: string,
    _options: UserReadOptions = {}
  ): Promise<User | null> {
    const user = this.users.get(email);
    return user ? clone(user) : null;
  }

  async getByUserId(userId: string): Promise<User | null> {
    const email = this.byUserId.get(userId);

    if (!email) {
      return null;
    }

    return this.getByEmail(email);
  }

  async list(limit: number, _cursor?: string): Promise<UserPage> {
    const items = [...this.users.values()]
      .filter((user) => user.entity === 'user')
      .slice(0, limit)
      .map(clone);

    return { items };
  }

  async create(user: User): Promise<void> {
    if (this.users.has(user.email)) {
      throw new EmailAlreadyExistsError();
    }

    this.users.set(user.email, clone(user));
    this.byUserId.set(user.userId, user.email);

    if (isActiveAdmin(user)) {
      this.activeAdmins += 1;
    }
  }

  async update(user: User, expectedVersion: number): Promise<void> {
    const current = this.users.get(user.email);

    if (!current || current.version !== expectedVersion) {
      throw new UserVersionConflictError();
    }

    this.users.set(user.email, clone(user));
  }

  async updateWithAdminCount(
    user: User,
    expectedVersion: number,
    delta: -1 | 1
  ): Promise<void> {
    const current = this.users.get(user.email);

    if (!current || current.version !== expectedVersion) {
      throw new UserVersionConflictError();
    }

    if (delta < 0 && this.activeAdmins <= 1) {
      throw new LastAdminProtectedError();
    }

    this.users.set(user.email, clone(user));
    this.activeAdmins += delta;
  }

  async bootstrapAdmin(user: User): Promise<boolean> {
    if (this.activeAdmins > 0 || this.users.has(user.email)) {
      return false;
    }

    this.users.set(user.email, clone(user));
    this.byUserId.set(user.userId, user.email);
    this.activeAdmins = 1;
    return true;
  }

  async getActiveAdminCount(): Promise<number> {
    return this.activeAdmins;
  }

  async touchLastLogin(email: string, at: string): Promise<void> {
    const current = this.users.get(email);

    if (!current) {
      return;
    }

    this.users.set(email, { ...current, lastLoginAt: at });
  }
}

export class InMemorySessionRepository implements SessionRepository {
  readonly sessions = new Map<string, Session>();

  async create(session: Session): Promise<void> {
    this.sessions.set(session.sessionId, clone(session));
  }

  async getById(sessionId: string): Promise<Session | null> {
    const session = this.sessions.get(sessionId);
    return session ? clone(session) : null;
  }

  async revoke(sessionId: string, at: string): Promise<void> {
    const session = this.sessions.get(sessionId);

    if (session && session.revokedAt === undefined) {
      this.sessions.set(sessionId, { ...session, revokedAt: at });
    }
  }

  async revokeAllForUser(userId: string, at: string): Promise<number> {
    let revoked = 0;

    for (const [sessionId, session] of this.sessions) {
      if (session.userId === userId && session.revokedAt === undefined) {
        this.sessions.set(sessionId, { ...session, revokedAt: at });
        revoked += 1;
      }
    }

    return revoked;
  }
}
