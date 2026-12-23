import { beforeAll, describe, expect, it } from 'vitest';
import { UserService } from '../src/services/user.service.js';
import { hashPassword, verifyPassword } from '../src/services/password.js';
import type { User } from '../src/schemas/user.js';
import { AppError } from '../src/errors.js';
import { UserTransactionConflictError } from '../src/repositories/user.repository.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';

const NOW = new Date('2026-01-01T12:00:00.000Z');

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword('initial-password-123');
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

const secondAdmin = makeUser({
  email: 'admin2@techstore.test',
  userId: 'usr-22222222-2222-2222-2222-222222222222',
  displayName: 'Admin 2'
});

function build(seed: User[] = [makeUser(), secondAdmin]) {
  const users = new InMemoryUserRepository(seed);
  const sessions = new InMemorySessionRepository();
  const service = new UserService(users, sessions, () => NOW);
  return { users, sessions, service };
}

describe('UserService.create', () => {
  it('crea un usuario y devuelve una vista sin passwordHash', async () => {
    const { service, users } = build();
    const actor = (await users.getByEmail('admin@techstore.test')) as User;

    const view = await service.create(
      {
        email: 'nuevo@techstore.test',
        displayName: 'Nuevo',
        password: 'nueva-password-123',
        role: 'USER'
      },
      actor
    );

    expect(view.email).toBe('nuevo@techstore.test');
    expect(view).not.toHaveProperty('passwordHash');

    const stored = await users.getByEmail('nuevo@techstore.test');
    expect(stored).not.toBeNull();
    expect(stored?.passwordHash).not.toBe('nueva-password-123');
    expect(await verifyPassword(stored?.passwordHash ?? '', 'nueva-password-123')).toBe(
      true
    );
  });

  it('rechaza email duplicado con 409', async () => {
    const { service, users } = build();
    const actor = (await users.getByEmail('admin@techstore.test')) as User;

    await expect(
      service.create(
        {
          email: 'admin@techstore.test',
          displayName: 'Duplicado',
          password: 'nueva-password-123',
          role: 'USER'
        },
        actor
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
  });
});

describe('UserService.update — protección del último ADMIN', () => {
  it('impide deshabilitar al último ADMIN activo', async () => {
    const { service, users } = build([makeUser()]);
    const actor = (await users.getByEmail('admin@techstore.test')) as User;

    await expect(
      service.update(
        actor.userId,
        { status: 'DISABLED' },
        actor
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    const stored = await users.getByEmail('admin@techstore.test');
    expect(stored?.status).toBe('ACTIVE');
  });

  it('impide degradar al último ADMIN activo', async () => {
    const { service, users } = build([makeUser()]);
    const actor = (await users.getByEmail('admin@techstore.test')) as User;

    await expect(
      service.update(actor.userId, { role: 'USER' }, actor)
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });
  });

  it('permite deshabilitar a un ADMIN cuando queda otro activo y revoca sesiones', async () => {
    const { service, users, sessions } = build();
    const actor = (await users.getByEmail('admin@techstore.test')) as User;
    const target = (await users.getByEmail('admin2@techstore.test')) as User;

    await sessions.create({
      sessionId: 'session-target-1234567890',
      userId: target.userId,
      email: target.email,
      createdAt: NOW.toISOString(),
      expiresAt: Math.floor(NOW.getTime() / 1000) + 3600
    });

    const view = await service.update(
      target.userId,
      { status: 'DISABLED' },
      actor
    );

    expect(view.status).toBe('DISABLED');
    expect(await users.getActiveAdminCount()).toBe(1);

    const storedSession = await sessions.getById('session-target-1234567890');
    expect(storedSession?.revokedAt).toBe(NOW.toISOString());
  });

  it('permite promover un USER a ADMIN y actualiza el contador', async () => {
    const user = makeUser({
      email: 'user@techstore.test',
      userId: 'usr-33333333-3333-3333-3333-333333333333',
      role: 'USER'
    });
    const { service, users } = build([makeUser(), user]);
    const actor = (await users.getByEmail('admin@techstore.test')) as User;

    await service.update(user.userId, { role: 'ADMIN' }, actor);
    expect(await users.getActiveAdminCount()).toBe(2);
  });

  it('no altera el contador si el cambio no afecta al rol/estado', async () => {
    const { service, users } = build();
    const actor = (await users.getByEmail('admin@techstore.test')) as User;

    await service.update(actor.userId, { displayName: 'Admin Renombrado' }, actor);
    expect(await users.getActiveAdminCount()).toBe(2);
  });
});

describe('UserService.resetPassword', () => {
  it('actualiza el hash, incrementa la versión y revoca sesiones', async () => {
    const { service, users, sessions } = build();
    const actor = (await users.getByEmail('admin@techstore.test')) as User;
    const target = (await users.getByEmail('admin2@techstore.test')) as User;

    await sessions.create({
      sessionId: 'session-reset-1234567890',
      userId: target.userId,
      email: target.email,
      createdAt: NOW.toISOString(),
      expiresAt: Math.floor(NOW.getTime() / 1000) + 3600
    });

    await service.resetPassword(target.userId, 'otra-password-456', actor);

    const stored = await users.getByEmail('admin2@techstore.test');
    expect(stored?.version).toBe(target.version + 1);
    expect(
      await verifyPassword(stored?.passwordHash ?? '', 'otra-password-456')
    ).toBe(true);
    expect((await sessions.getById('session-reset-1234567890'))?.revokedAt).toBe(
      NOW.toISOString()
    );
  });
});

describe('UserService.list', () => {
  it('devuelve vistas sin passwordHash', async () => {
    const { service } = build();

    const result = await service.list({ limit: 10 });
    expect(result.count).toBe(2);
    for (const item of result.items) {
      expect(item).not.toHaveProperty('passwordHash');
    }
  });

  it('traduce un cursor inválido a 400', async () => {
    const { service, users } = build();
    const broken = Object.create(users) as InMemoryUserRepository;
    broken.list = async () => {
      throw new Error('Cursor inválido');
    };
    const brokenService = new UserService(broken, new InMemorySessionRepository());

    await expect(brokenService.list({ limit: 10 })).rejects.toBeInstanceOf(
      AppError
    );
  });
});
