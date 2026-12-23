import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/services/password.js';
import type { User } from '../src/schemas/user.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';

const ORIGIN = 'http://localhost:4200';
const PASSWORD = 'api-password-123';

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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'usr-00000000-0000-0000-0000-000000000000',
    updatedBy: 'usr-00000000-0000-0000-0000-000000000000',
    version: 0,
    entity: 'user',
    ...overrides
  };
}

function build(seed: User[]) {
  const users = new InMemoryUserRepository(seed);
  const sessions = new InMemorySessionRepository();
  const app = createApp({
    productRepository: {
      getById: async () => null,
      getByIds: async () => [],
      list: async () => ({ items: [] }),
      updateImages: async () => {
        throw new Error('No implementado en esta prueba.');
      },
      create: async () => {
        throw new Error('No implementado en esta prueba.');
      },
      update: async () => {
        throw new Error('No implementado en esta prueba.');
      },
      softDelete: async () => {
        throw new Error('No implementado en esta prueba.');
      }
    },
    userRepository: users,
    sessionRepository: sessions,
    llmClient: { complete: async () => ({ content: '', toolCalls: [] }) },
    healthCheck: async () => ({ status: 'ready', checks: {} }),
    allowedOrigin: ORIGIN,
    cookieOptions: { secure: false, ttlMs: 480 * 60 * 1000 }
  });

  return { app, users, sessions };
}

function cookieHeader(response: request.Response): string {
  const raw = response.headers['set-cookie'];
  const cookies = Array.isArray(raw) ? raw : [raw];
  const session = cookies.find((cookie) => cookie.startsWith('ts_session='));

  if (!session) {
    throw new Error('cookie de sesión esperada');
  }

  return session.split(';')[0] ?? '';
}

describe('API /api/auth', () => {
  it('inicia sesión con cookie HttpOnly y sin exponer el hash', async () => {
    const { app } = build([makeUser()]);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ADMIN@techstore.test', password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      email: 'admin@techstore.test',
      role: 'ADMIN'
    });
    expect(response.body.user).not.toHaveProperty('passwordHash');

    const raw = response.headers['set-cookie'];
    const cookie = (Array.isArray(raw) ? raw : [raw]).join(';');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(response.headers['cache-control']).toContain('no-store');
  });

  it('devuelve 401 con credenciales inválidas sin filtrar el motivo', async () => {
    const { app } = build([makeUser()]);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@techstore.test', password: 'incorrecta-123' });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(response.body.message).not.toContain('email');
  });

  it('permite consultar /me con la cookie y logout la invalida', async () => {
    const { app } = build([makeUser()]);
    const agent = request.agent(app);

    const login = await agent
      .post('/api/auth/login')
      .send({ email: 'admin@techstore.test', password: PASSWORD });
    expect(login.status).toBe(200);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('admin@techstore.test');

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);

    const after = await agent.get('/api/auth/me');
    expect(after.status).toBe(401);
  });

  it('rechaza /me sin cookie', async () => {
    const { app } = build([makeUser()]);

    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });

  it('rechaza mutaciones con Origin distinto', async () => {
    const { app } = build([makeUser()]);

    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://evil.test')
      .send({ email: 'admin@techstore.test', password: PASSWORD });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe('FORBIDDEN');
  });
});

describe('API /api/admin/users', () => {
  it('rechaza a USER con 403', async () => {
    const user = makeUser({
      email: 'user@techstore.test',
      userId: 'usr-33333333-3333-3333-3333-333333333333',
      role: 'USER'
    });
    const { app } = build([makeUser(), user]);
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({ email: 'user@techstore.test', password: PASSWORD });

    const response = await agent.get('/api/admin/users');
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('FORBIDDEN');
  });

  it('permite a ADMIN listar usuarios sin exponer hashes', async () => {
    const { app } = build([makeUser()]);
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({ email: 'admin@techstore.test', password: PASSWORD });

    const response = await agent.get('/api/admin/users');
    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.items[0]).not.toHaveProperty('passwordHash');
  });

  it('rechaza creación a USER', async () => {
    const user = makeUser({
      email: 'user@techstore.test',
      userId: 'usr-33333333-3333-3333-3333-333333333333',
      role: 'USER'
    });
    const { app } = build([makeUser(), user]);
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({ email: 'user@techstore.test', password: PASSWORD });

    const response = await agent.post('/api/admin/users').send({
      email: 'nuevo@techstore.test',
      displayName: 'Nuevo',
      password: 'nueva-password-123',
      role: 'ADMIN'
    });

    expect(response.status).toBe(403);
  });

  it('permite a ADMIN crear usuarios y devuelve 201', async () => {
    const { app } = build([makeUser()]);
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({ email: 'admin@techstore.test', password: PASSWORD });

    const response = await agent.post('/api/admin/users').send({
      email: 'nuevo@techstore.test',
      displayName: 'Nuevo',
      password: 'nueva-password-123',
      role: 'USER'
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('nuevo@techstore.test');
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('impide al ADMIN deshabilitarse a sí mismo si es el último', async () => {
    const { app, users } = build([makeUser()]);
    const agent = request.agent(app);

    await agent
      .post('/api/auth/login')
      .send({ email: 'admin@techstore.test', password: PASSWORD });

    const response = await agent
      .patch('/api/admin/users/usr-11111111-1111-1111-1111-111111111111')
      .send({ status: 'DISABLED' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CONFLICT');
    expect((await users.getByEmail('admin@techstore.test'))?.status).toBe(
      'ACTIVE'
    );
  });
});

describe('API /api/auth — throttle', () => {
  it('limita intentos repetidos', async () => {
    const { app } = build([makeUser()]);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@techstore.test', password: 'incorrecta-123' });
      expect(response.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@techstore.test', password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMITED');
  });
});
