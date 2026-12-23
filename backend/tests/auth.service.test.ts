import { beforeAll, describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import { AuthService, LoginThrottle } from '../src/services/auth.service.js';
import { hashPassword } from '../src/services/password.js';
import type { User } from '../src/schemas/user.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';

const NOW = new Date('2026-01-01T12:00:00.000Z');
const PASSWORD = 'correct-horse-battery';

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

function makeUser(overrides: Partial<User> = {}): User {
  return {
    email: 'admin@techstore.test',
    userId: 'usr-11111111-1111-1111-1111-111111111111',
    displayName: 'Admin',
    passwordHash,
    role: 'ADMIN',
    status: 'ACTIVE',
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    createdBy: 'usr-00000000-0000-0000-0000-000000000000',
    updatedBy: 'usr-00000000-0000-0000-0000-000000000000',
    version: 0,
    entity: 'user',
    ...overrides
  };
}

function build(seed: User[] = [makeUser()]) {
  const users = new InMemoryUserRepository(seed);
  const sessions = new InMemorySessionRepository();
  const service = new AuthService({
    userRepository: users,
    sessionRepository: sessions,
    ttlMinutes: 480,
    now: () => NOW,
    throttle: new LoginThrottle(3, 60_000)
  });

  return { users, sessions, service };
}

describe('AuthService.login', () => {
  it('crea una sesión opaca de 8 horas para credenciales válidas', async () => {
    const { sessions, service } = build();

    const result = await service.login(' Admin@TechStore.test ', PASSWORD);

    expect(result.user.email).toBe('admin@techstore.test');
    expect(result.sessionId).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(result.expiresAt).toBe(
      Math.floor(NOW.getTime() / 1000) + 8 * 60 * 60
    );

    const stored = await sessions.getById(result.sessionId);
    expect(stored).toMatchObject({
      userId: result.user.userId,
      email: 'admin@techstore.test',
      expiresAt: result.expiresAt
    });
  });

  it('rechaza contraseña incorrecta sin revelar el motivo', async () => {
    const { service } = build();

    await expect(
      service.login('admin@techstore.test', 'wrong-password-123')
    ).rejects.toMatchObject({ statusCode: 401, code: 'UNAUTHENTICATED' });
  });

  it('rechaza email inexistente con el mismo código', async () => {
    const { service } = build([]);

    await expect(
      service.login('nobody@techstore.test', PASSWORD)
    ).rejects.toMatchObject({ statusCode: 401, code: 'UNAUTHENTICATED' });
  });

  it('rechaza cuentas deshabilitadas con la misma respuesta genérica', async () => {
    const { service } = build([makeUser({ status: 'DISABLED' })]);

    await expect(
      service.login('admin@techstore.test', PASSWORD)
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
      message: 'Credenciales inválidas.'
    });
  });

  it('registra lastLoginAt sin alterar updatedAt', async () => {
    const { users, service } = build();
    const before = await users.getByEmail('admin@techstore.test');

    const login = await service.login('admin@techstore.test', PASSWORD);
    const after = await users.getByEmail('admin@techstore.test');

    expect(login.user.lastLoginAt).toBe(NOW.toISOString());
    expect(after?.lastLoginAt).toBe(NOW.toISOString());
    expect(after?.updatedAt).toBe(before?.updatedAt);
  });

  it('aplica throttle local tras varios fallos', async () => {
    const { service } = build();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(
        service.login('admin@techstore.test', 'wrong-password-123')
      ).rejects.toMatchObject({ statusCode: 401 });
    }

    await expect(
      service.login('admin@techstore.test', PASSWORD)
    ).rejects.toMatchObject({ statusCode: 429, code: 'RATE_LIMITED' });
  });
});

describe('AuthService.authenticate', () => {
  it('resuelve el usuario por userId y sesión vigente', async () => {
    const { service } = build();
    const login = await service.login('admin@techstore.test', PASSWORD);

    const user = await service.authenticate(login.sessionId);
    expect(user.userId).toBe('usr-11111111-1111-1111-1111-111111111111');
  });

  it('rechaza sesión ausente, revocada o expirada', async () => {
    const { service, sessions } = build();
    const login = await service.login('admin@techstore.test', PASSWORD);

    await expect(service.authenticate(undefined)).rejects.toMatchObject({
      statusCode: 401
    });

    await service.logout(login.sessionId);
    await expect(service.authenticate(login.sessionId)).rejects.toMatchObject({
      statusCode: 401
    });

    const stored = await sessions.getById(login.sessionId);
    if (!stored) {
      throw new Error('sesión esperada');
    }

    sessions.sessions.set(login.sessionId, {
      ...stored,
      revokedAt: undefined,
      expiresAt: Math.floor(NOW.getTime() / 1000) - 1
    });

    await expect(service.authenticate(login.sessionId)).rejects.toMatchObject({
      statusCode: 401
    });
  });

  it('rechaza la sesión si el usuario fue deshabilitado', async () => {
    const { service, users } = build();
    const login = await service.login('admin@techstore.test', PASSWORD);
    const user = await users.getByEmail('admin@techstore.test');

    if (!user) {
      throw new Error('usuario esperado');
    }

    users.users.set(user.email, { ...user, status: 'DISABLED' });

    await expect(service.authenticate(login.sessionId)).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN'
    });
  });
});

describe('AuthService.bootstrap', () => {
  it('crea el primer ADMIN y es idempotente', async () => {
    const { users, service } = build([]);

    const first = await service.bootstrap(
      'Root@TechStore.test',
      'bootstrap-password-123',
      'Root'
    );
    const second = await service.bootstrap(
      'other@techstore.test',
      'bootstrap-password-123',
      'Other'
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(await users.getActiveAdminCount()).toBe(1);

    const root = await users.getByEmail('root@techstore.test');
    expect(root?.role).toBe('ADMIN');
    expect(root?.passwordHash).not.toBe('bootstrap-password-123');
  });

  it('serializa bootstraps concurrentes y solo uno crea ADMIN', async () => {
    const { users, service } = build([]);

    const results = await Promise.all([
      service.bootstrap('a@techstore.test', 'bootstrap-password-123', 'Admin A'),
      service.bootstrap('b@techstore.test', 'bootstrap-password-123', 'Admin B')
    ]);

    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(await users.getActiveAdminCount()).toBe(1);
  });

  it('valida el email y la contraseña antes de escribir', async () => {
    const { service } = build([]);

    await expect(
      service.bootstrap('no-es-email', 'bootstrap-password-123', 'Root')
    ).rejects.toBeInstanceOf(Error);

    await expect(
      service.bootstrap('root@techstore.test', 'corta', 'Root')
    ).rejects.toBeInstanceOf(Error);
  });
});

describe('LoginThrottle', () => {
  it('expone el error tipado de la API', () => {
    const throttle = new LoginThrottle(1, 60_000);
    throttle.recordFailure('key');

    try {
      throttle.assertAllowed('key');
      throw new Error('se esperaba un error');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('RATE_LIMITED');
    }
  });
});
