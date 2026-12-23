import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/services/password.js';
import type { User } from '../src/schemas/user.js';
import { InMemorySessionRepository, InMemoryUserRepository } from './fakes.js';
import { InMemoryCatalogCategoryRepository } from './fakes-catalog-category.js';
import { FakeRepository, ScriptedLlm } from './helpers.js';

const ORIGIN = 'http://localhost:4200';
const PASSWORD = 'admin-categories-password-123';
const ADMIN_ID = 'usr-11111111-1111-1111-1111-111111111111';
const USER_ID = 'usr-33333333-3333-3333-3333-333333333333';

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

function makeUser(overrides: Partial<User> = {}): User {
  return {
    email: 'admin@techstore.test',
    userId: ADMIN_ID,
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

function build() {
  const products = new FakeRepository();
  const categories = new InMemoryCatalogCategoryRepository();
  const users = new InMemoryUserRepository([
    makeUser(),
    makeUser({
      email: 'user@techstore.test',
      userId: USER_ID,
      role: 'USER'
    })
  ]);
  const sessions = new InMemorySessionRepository();
  const app = createApp({
    productRepository: products,
    catalogCategoryRepository: categories,
    userRepository: users,
    sessionRepository: sessions,
    llmClient: new ScriptedLlm([]),
    allowedOrigin: ORIGIN,
    cookieOptions: { secure: false, ttlMs: 480 * 60 * 1000 }
  });

  return { app, products, categories };
}

async function login(
  app: ReturnType<typeof build>['app'],
  email = 'admin@techstore.test'
): Promise<ReturnType<typeof request.agent>> {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });

  if (response.status !== 200) {
    throw new Error(`Login falló con ${response.status}`);
  }

  return agent;
}

describe('API /api/admin/categories', () => {
  it('exige autenticación y rol ADMIN', async () => {
    const { app } = build();

    const anonymous = await request(app).get('/api/admin/categories');
    expect(anonymous.status).toBe(401);

    const user = await login(app, 'user@techstore.test');
    const forbidden = await user.get('/api/admin/categories');
    expect(forbidden.status).toBe(403);
  });

  it('lista la categoría reservada desde el primer momento', async () => {
    const { app } = build();
    const agent = await login(app);

    const response = await agent.get('/api/admin/categories');

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'uncategorized',
          name: 'Sin categoría',
          isReserved: true,
          isActive: true
        })
      ])
    );
  });

  it('crea, renombra, desactiva y elimina una categoría vacía', async () => {
    const { app } = build();
    const agent = await login(app);

    const created = await agent
      .post('/api/admin/categories')
      .send({ name: '  Accesorios   gamer  ' });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: 'Accesorios gamer',
      isActive: true,
      isReserved: false,
      productCount: 0,
      version: 0
    });

    const renamed = await agent
      .patch(`/api/admin/categories/${created.body.id}`)
      .send({ name: 'Accesorios premium', expectedVersion: created.body.version });

    expect(renamed.status).toBe(200);
    expect(renamed.body.name).toBe('Accesorios premium');
    expect(renamed.body.version).toBe(1);

    const disabled = await agent
      .patch(`/api/admin/categories/${created.body.id}`)
      .send({ isActive: false, expectedVersion: renamed.body.version });

    expect(disabled.status).toBe(200);
    expect(disabled.body.isActive).toBe(false);

    const removed = await agent
      .delete(`/api/admin/categories/${created.body.id}`)
      .send({ expectedVersion: disabled.body.version });

    expect(removed.status).toBe(204);
    expect(
      (await agent.get(`/api/admin/categories/${created.body.id}`)).status
    ).toBe(404);
  });

  it('valida nombres y protege la categoría reservada', async () => {
    const { app } = build();
    const agent = await login(app);

    expect(
      (
        await agent.post('/api/admin/categories').send({ name: 'a' })
      ).status
    ).toBe(400);

    expect(
      (
        await agent
          .patch('/api/admin/categories/uncategorized')
          .send({ name: 'Otra', expectedVersion: 0 })
      ).status
    ).toBe(409);

    expect(
      (
        await agent
          .delete('/api/admin/categories/uncategorized')
          .send({ expectedVersion: 0 })
      ).status
    ).toBe(409);
  });

  it('reasigna un producto sin modificar sus datos y actualiza contadores', async () => {
    const { app, products } = build();
    const agent = await login(app);
    const before = await products.getById('lap-001', {
      scope: 'admin',
      includeDeleted: true
    });

    const created = await agent
      .post('/api/admin/categories')
      .send({ name: 'Portátiles' });
    const categoryId = created.body.id as string;

    const assigned = await agent.put(
      `/api/admin/categories/${categoryId}/products/lap-001`
    );

    expect(assigned.status).toBe(200);
    expect(assigned.body).toMatchObject({
      productId: 'lap-001',
      categoryId,
      categoryName: 'Portátiles'
    });

    const after = await products.getById('lap-001', {
      scope: 'admin',
      includeDeleted: true
    });
    expect(after).toEqual(before);

    const list = await agent.get(
      `/api/admin/categories/${categoryId}/products`
    );
    expect(list.status).toBe(200);
    expect(list.body.items.map((item: { id: string }) => item.id)).toEqual([
      'lap-001'
    ]);

    const assignments = await agent.get(
      '/api/admin/categories/assignments?productIds=lap-001,lap-002'
    );
    expect(assignments.status).toBe(200);
    expect(assignments.body.items).toEqual([
      expect.objectContaining({ productId: 'lap-001', categoryId }),
      expect.objectContaining({
        productId: 'lap-002',
        categoryId: 'uncategorized'
      })
    ]);
  });

  it('no elimina una categoría con productos y permite vaciarla', async () => {
    const { app, products } = build();
    const agent = await login(app);

    const created = await agent
      .post('/api/admin/categories')
      .send({ name: 'Con stock' });
    const categoryId = created.body.id as string;
    await agent.put(`/api/admin/categories/${categoryId}/products/lap-002`);

    const current = await agent.get(`/api/admin/categories/${categoryId}`);
    const blocked = await agent
      .delete(`/api/admin/categories/${categoryId}`)
      .send({ expectedVersion: current.body.version });

    expect(blocked.status).toBe(409);
    expect(blocked.body.details).toMatchObject({
      reason: 'CATEGORY_NOT_EMPTY'
    });

    const moved = await agent.put(
      `/api/admin/categories/uncategorized/products/lap-002`
    );
    expect(moved.status).toBe(200);

    const afterMove = await agent.get(`/api/admin/categories/${categoryId}`);
    const removed = await agent
      .delete(`/api/admin/categories/${categoryId}`)
      .send({ expectedVersion: afterMove.body.version });

    expect(removed.status).toBe(204);
    expect(
      await products.getById('lap-002', { scope: 'admin', includeDeleted: true })
    ).not.toBeNull();
  });

  it('pagina categorías y productos con cursor real', async () => {
    const { app } = build();
    const agent = await login(app);

    await agent.post('/api/admin/categories').send({ name: 'Uno' });
    await agent.post('/api/admin/categories').send({ name: 'Dos' });
    await agent.post('/api/admin/categories').send({ name: 'Tres' });

    const first = await agent.get('/api/admin/categories?limit=2');
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.nextCursor).toBeDefined();

    const second = await agent.get(
      `/api/admin/categories?limit=2&cursor=${encodeURIComponent(
        first.body.nextCursor
      )}`
    );
    expect(second.status).toBe(200);

    const ids = [...first.body.items, ...second.body.items].map(
      (item: { id: string }) => item.id
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('rechaza cursores inválidos y recursos inexistentes', async () => {
    const { app } = build();
    const agent = await login(app);

    expect(
      (
        await agent.get('/api/admin/categories?cursor=no-es-un-cursor')
      ).status
    ).toBe(400);

    expect(
      (await agent.get('/api/admin/categories/cat-00000000-0000-4000-8000-000000000000')).status
    ).toBe(404);

    const category = await agent
      .post('/api/admin/categories')
      .send({ name: 'Destino' });

    expect(
      (
        await agent.put(
          `/api/admin/categories/${category.body.id}/products/lap-ffffffff-ffff-4fff-8fff-ffffffffffff`
        )
      ).status
    ).toBe(404);
  });

  it('rechaza mutaciones con Origin no permitido', async () => {
    const { app } = build();
    const agent = await login(app);

    const response = await agent
      .post('/api/admin/categories')
      .set('Origin', 'http://evil.example')
      .send({ name: 'No permitida' });

    expect(response.status).toBe(403);
  });
});
