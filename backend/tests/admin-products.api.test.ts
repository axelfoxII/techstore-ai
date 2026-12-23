import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/services/password.js';
import type { Product } from '../src/schemas/product.js';
import type { User } from '../src/schemas/user.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

const ORIGIN = 'http://localhost:4200';
const PASSWORD = 'admin-products-password-123';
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

function build(options: {
  repository?: FakeRepository;
  script?: ConstructorParameters<typeof ScriptedLlm>[0];
} = {}) {
  const repository = options.repository ?? new FakeRepository();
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
    productRepository: repository,
    userRepository: users,
    sessionRepository: sessions,
    llmClient: new ScriptedLlm(options.script ?? []),
    healthCheck: async () => ({ status: 'ready', checks: {} }),
    allowedOrigin: ORIGIN,
    cookieOptions: { secure: false, ttlMs: 480 * 60 * 1000 }
  });

  return { app, repository };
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

function laptopPayload(overrides: Record<string, unknown> = {}) {
  return {
    category: 'laptop',
    name: 'Portátil Admin de Prueba',
    brand: 'TestBrand',
    price: 1234,
    currency: 'USD',
    stock: 5,
    description:
      'Producto creado exclusivamente por la suite administrativa aislada.',
    keywords: ['admin', 'prueba', 'laptop'],
    specs: {
      cpu: 'Ryzen 7 7840U',
      ramGb: 16,
      storageGb: 512,
      storageType: 'SSD',
      screenInches: 14,
      resolution: '2880x1800',
      gpu: 'Radeon 780M',
      os: 'Windows 11',
      weightKg: 1.3
    },
    ...overrides
  };
}

async function createProduct(
  agent: ReturnType<typeof request.agent>,
  overrides: Record<string, unknown> = {}
) {
  const response = await agent
    .post('/api/admin/products')
    .send(laptopPayload(overrides));

  expect(response.status).toBe(201);
  return response;
}

function laptopSpecs(overrides: Record<string, unknown> = {}) {
  return {
    ...(laptopPayload().specs as Record<string, unknown>),
    ...overrides
  };
}

function componentPayload(overrides: Record<string, unknown> = {}) {
  return {
    category: 'component',
    name: 'SSD Componente de Prueba',
    brand: 'TestBrand',
    price: 99,
    currency: 'USD',
    stock: 7,
    description:
      'Componente creado exclusivamente por la suite administrativa aislada.',
    keywords: ['componente', 'ssd', 'prueba'],
    specs: {
      kind: 'ssd',
      capacityGb: 512,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 5000,
      writeMbps: 4000,
      speedMhz: 5600
    },
    ...overrides
  };
}

function expectAdminProjection(product: Record<string, unknown>): void {
  expect(product).not.toHaveProperty('searchText');
  expect(product).toHaveProperty('version');
  expect(product).toHaveProperty('isDeleted');
  expect(product).toHaveProperty('inStock');
}

describe('API /api/admin/products', () => {
  it('exige autenticación y rol ADMIN', async () => {
    const { app } = build();

    const anonymous = await request(app).get('/api/admin/products');
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.code).toBe('UNAUTHENTICATED');

    const user = await login(app, 'user@techstore.test');
    const forbidden = await user.get('/api/admin/products');
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');
  });

  it('rechaza mutaciones con Origin no permitido', async () => {
    const { app } = build();
    const agent = await login(app);

    const response = await agent
      .post('/api/admin/products')
      .set('Origin', 'http://evil.test')
      .send(laptopPayload());

    expect(response.status).toBe(403);
    expect(response.body.code).toBe('FORBIDDEN');
  });

  it('lista con la proyección administrativa y metadatos de concurrencia', async () => {
    const { app } = build();
    const agent = await login(app);

    const response = await agent.get('/api/admin/products?limit=5');

    expect(response.status).toBe(200);
    expect(response.body.count).toBeGreaterThan(0);
    expectAdminProjection(response.body.items[0]);
    expect(response.body.items[0]).not.toHaveProperty('passwordHash');
  });

  it('crea un producto validado con ID generado y rechaza campos internos', async () => {
    const { app, repository } = build();
    const agent = await login(app);

    const created = await createProduct(agent);

    expect(created.body).toMatchObject({
      version: 0,
      isDeleted: false,
      createdBy: ADMIN_ID,
      updatedBy: ADMIN_ID
    });
    expect(created.body.id).toMatch(
      /^lap-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
    expectAdminProjection(created.body);

    const internalField = await agent
      .post('/api/admin/products')
      .send(laptopPayload({ id: 'lap-901', version: 99 }));

    expect(internalField.status).toBe(400);
    expect(internalField.body.code).toBe('VALIDATION_ERROR');

    expect(await repository.getById(created.body.id)).not.toBeNull();
  });

  it('exige expectedVersion y rechaza campos inmutables en PATCH', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await createProduct(agent);
    const id = created.body.id as string;

    const missingVersion = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ price: 1200 });

    expect(missingVersion.status).toBe(400);

    const immutableId = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 0, id: 'lap-901' });

    expect(immutableId.status).toBe(400);

    const immutableCategory = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 0, category: 'monitor' });

    expect(immutableCategory.status).toBe(400);
    expect(immutableCategory.body.message).toContain('categoría');
  });

  it('acepta macOS en las especificaciones de un portátil', async () => {
    const { app } = build();
    const agent = await login(app);

    const response = await createProduct(agent, {
      specs: laptopSpecs({ os: 'macOS' })
    });

    expect(response.body.specs.os).toBe('macOS');
  });

  it('permite editar las especificaciones con validación por categoría', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await createProduct(agent);
    const id = created.body.id as string;

    const updated = await agent
      .patch(`/api/admin/products/${id}`)
      .send({
        expectedVersion: 0,
        specs: laptopSpecs({
          cpu: 'Intel Core Ultra 7 155H',
          ramGb: 32,
          os: 'macOS'
        })
      });

    expect(updated.status).toBe(200);
    expect(updated.body.specs).toMatchObject({
      cpu: 'Intel Core Ultra 7 155H',
      ramGb: 32,
      os: 'macOS'
    });
    expect(updated.body.name).toBe(created.body.name);
    expect(updated.body.version).toBe(1);

    const invalid = await agent
      .patch(`/api/admin/products/${id}`)
      .send({
        expectedVersion: 1,
        specs: laptopSpecs({ screenInches: 5 })
      });

    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');

    const wrongCategory = await agent
      .patch(`/api/admin/products/${id}`)
      .send({
        expectedVersion: 1,
        specs: {
          screenInches: 27,
          resolution: '2560x1440',
          panel: 'IPS',
          refreshHz: 144,
          responseMs: 1,
          aspectRatio: '16:9',
          ports: ['HDMI'],
          curved: false,
          speakers: true
        }
      });

    expect(wrongCategory.status).toBe(400);
    expect(wrongCategory.body.code).toBe('VALIDATION_ERROR');
  });

  it('editar campos comerciales o specs conserva la galería existente', async () => {
    const { app, repository } = build();
    const agent = await login(app);
    const created = await createProduct(agent);
    const id = created.body.id as string;

    await repository.updateImages(
      id,
      [
        {
          imageId: 'img-901',
          publicId: `techstore/products/${id}/img-901`,
          secureUrl: 'https://example.test/lap-900.png',
          format: 'png',
          width: 1,
          height: 1,
          bytes: 10,
          isPrimary: true,
          position: 0
        }
      ],
      {
        expectedVersion: 0,
        updatedAt: '2026-01-02T00:00:00.000Z',
        updatedBy: ADMIN_ID
      }
    );

    const updated = await agent
      .patch(`/api/admin/products/${id}`)
      .send({
        expectedVersion: 1,
        price: 999,
        specs: laptopSpecs({ ramGb: 24 })
      });

    expect(updated.status).toBe(200);
    expect(updated.body.images).toHaveLength(1);
    expect(updated.body.images[0]).toMatchObject({
      imageId: 'img-901',
      isPrimary: true,
      position: 0
    });
    expect(updated.body.specs.ramGb).toBe(24);
  });

  it('actualiza con control de versión y devuelve 409 ante conflicto', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await createProduct(agent);
    const id = created.body.id as string;

    const first = await agent
      .patch(`/api/admin/products/${id}`)
      .send({
        expectedVersion: created.body.version,
        price: 1199,
        stock: 3,
        imageUrl: null
      });

    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ price: 1199, stock: 3, version: 1 });
    expect(first.body).not.toHaveProperty('imageUrl');

    const stale = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: created.body.version, price: 999 });

    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('CONFLICT');
  });

  it('da de baja lógicamente y la oculta del catálogo público y del chat', async () => {
    const { app } = build({
      script: [
        {
          content: null,
          toolCalls: [
            toolCall('search_products', {
              query: 'Portátil Admin de Prueba',
              inStockOnly: true
            })
          ]
        },
        { content: 'No hay coincidencias.', toolCalls: [] }
      ]
    });
    const agent = await login(app);
    const created = await createProduct(agent);
    const id = created.body.id as string;

    const withoutVersion = await agent.delete(`/api/admin/products/${id}`);
    expect(withoutVersion.status).toBe(400);
    expect(withoutVersion.body.code).toBe('VALIDATION_ERROR');

    const deleted = await agent
      .delete(`/api/admin/products/${id}`)
      .send({ expectedVersion: 0 });

    expect(deleted.status).toBe(200);
    expect(deleted.body).toMatchObject({
      id,
      isDeleted: true,
      version: 1,
      deletedBy: ADMIN_ID
    });

    const publicDetail = await request(app).get(`/api/products/${id}`);
    expect(publicDetail.status).toBe(404);

    const publicList = await request(app).get(
      '/api/products?q=Port%C3%A1til%20Admin%20de%20Prueba'
    );
    expect(publicList.status).toBe(200);
    expect(publicList.body.items).toHaveLength(0);

    const defaultAdminList = await agent.get(
      '/api/admin/products?q=Port%C3%A1til%20Admin%20de%20Prueba'
    );
    expect(defaultAdminList.body.items).toHaveLength(0);

    const withDeleted = await agent.get(
      '/api/admin/products?q=Port%C3%A1til%20Admin%20de%20Prueba&includeDeleted=true'
    );
    expect(withDeleted.body.items).toHaveLength(1);
    expect(withDeleted.body.items[0].isDeleted).toBe(true);

    const chat = await request(app)
      .post('/api/chat')
      .send({ message: 'Busco el Portátil Admin de Prueba' });

    expect(chat.status).toBe(200);
    expect(
      (chat.body.products as Product[]).some((product) => product.id === id)
    ).toBe(false);
  });

  it('rechaza una segunda baja y conserva la galería existente', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await createProduct(agent);
    const id = created.body.id as string;

    const first = await agent
      .delete(`/api/admin/products/${id}`)
      .send({ expectedVersion: 0 });
    expect(first.status).toBe(200);

    const second = await agent
      .delete(`/api/admin/products/${id}`)
      .send({ expectedVersion: 1 });

    expect(second.status).toBe(409);
    expect(second.body.code).toBe('CONFLICT');

    const gallery = await agent.get(`/api/admin/products/${id}/images`);
    expect(gallery.status).toBe(200);
    expect(gallery.body).toMatchObject({ productId: id, count: 0 });
  });

  it('trata un producto heredado sin version como versión 0 en PATCH', async () => {
    const { app } = build();
    const agent = await login(app);

    for (const expectedVersion of [1, 999]) {
      const response = await agent
        .patch('/api/admin/products/lap-001')
        .send({ expectedVersion, price: 123 });

      expect(response.status).toBe(409);
      expect(response.body.code).toBe('CONFLICT');
      expect(response.body.details).toMatchObject({
        reason: 'VERSION_CONFLICT'
      });
    }

    const accepted = await agent
      .patch('/api/admin/products/lap-001')
      .send({ expectedVersion: 0, price: 123 });

    expect(accepted.status).toBe(200);
    expect(accepted.body).toMatchObject({ id: 'lap-001', price: 123, version: 1 });
  });

  it('trata un producto heredado sin version como versión 0 en DELETE', async () => {
    const { app } = build();
    const agent = await login(app);

    for (const expectedVersion of [1, 999]) {
      const response = await agent
        .delete('/api/admin/products/lap-002')
        .send({ expectedVersion });

      expect(response.status).toBe(409);
      expect(response.body.code).toBe('CONFLICT');
      expect(response.body.details).toMatchObject({
        reason: 'VERSION_CONFLICT'
      });
    }

    const accepted = await agent
      .delete('/api/admin/products/lap-002')
      .send({ expectedVersion: 0 });

    expect(accepted.status).toBe(200);
    expect(accepted.body).toMatchObject({
      id: 'lap-002',
      isDeleted: true,
      version: 1
    });
  });

  it('crea productos sin garantía y no persiste un valor ficticio', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await createProduct(agent);

    expect(created.body).not.toHaveProperty('warranty');

    const fetched = await agent.get(`/api/admin/products/${created.body.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body).not.toHaveProperty('warranty');
  });

  it('persiste y recupera garantías de 12 meses y de 2 años', async () => {
    const { app } = build();
    const agent = await login(app);

    const twelveMonths = await createProduct(agent, {
      warranty: { duration: 12, unit: 'months' }
    });
    expect(twelveMonths.body.warranty).toEqual({
      duration: 12,
      unit: 'months'
    });

    const twoYears = await createProduct(agent, {
      warranty: { duration: 2, unit: 'years' }
    });
    expect(twoYears.body.warranty).toEqual({ duration: 2, unit: 'years' });

    const fetched = await agent.get(
      `/api/admin/products/${twelveMonths.body.id}`
    );
    expect(fetched.body.warranty).toEqual({
      duration: 12,
      unit: 'months'
    });
  });

  it('rechaza garantías incompletas, no positivas o no enteras', async () => {
    const { app } = build();
    const agent = await login(app);

    const invalidValues: unknown[] = [
      { unit: 'months' },
      { duration: 0, unit: 'months' },
      { duration: -1, unit: 'months' },
      { duration: 1.5, unit: 'years' }
    ];

    for (const warranty of invalidValues) {
      const response = await agent
        .post('/api/admin/products')
        .send(laptopPayload({ warranty }));

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    }
  });

  it('preserva la garantía al editar otros campos, permite cambiarla y quitarla', async () => {
    const { app, repository } = build();
    const agent = await login(app);
    const created = await createProduct(agent, {
      warranty: { duration: 12, unit: 'months' }
    });
    const id = created.body.id as string;

    const renamed = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 0, name: 'Portátil con garantía conservada' });

    expect(renamed.status).toBe(200);
    expect(renamed.body.warranty).toEqual({
      duration: 12,
      unit: 'months'
    });

    const changed = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 1, warranty: { duration: 3, unit: 'years' } });

    expect(changed.status).toBe(200);
    expect(changed.body.warranty).toEqual({ duration: 3, unit: 'years' });
    expect((await repository.getById(id, { scope: 'admin' }))?.warranty).toEqual({
      duration: 3,
      unit: 'years'
    });

    const removed = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 2, warranty: null });

    expect(removed.status).toBe(200);
    expect(removed.body).not.toHaveProperty('warranty');
    expect(
      (await repository.getById(id, { scope: 'admin' }))?.warranty
    ).toBeUndefined();
  });

  it('incluye la garantía en la proyección pública y mantiene compatibilidad con productos anteriores', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await createProduct(agent, {
      warranty: { duration: 2, unit: 'years' }
    });

    const publicProduct = await agent.get(`/api/products/${created.body.id}`);
    expect(publicProduct.status).toBe(200);
    expect(publicProduct.body.warranty).toEqual({
      duration: 2,
      unit: 'years'
    });

    const oldProduct = await agent.get(`/api/admin/products/${created.body.id}`);
    expect(oldProduct.status).toBe(200);

    const legacy = await agent.get('/api/products/lap-001');
    expect(legacy.status).toBe(200);
    expect(legacy.body).not.toHaveProperty('warranty');
  });

  it('crea Componentes con campos completos o con opcionales omitidos', async () => {
    const { app } = build();
    const agent = await login(app);

    const complete = await agent
      .post('/api/admin/products')
      .send(componentPayload());
    expect(complete.status).toBe(201);
    expect(complete.body.specs).toMatchObject({
      kind: 'ssd',
      capacityGb: 512,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 5000,
      writeMbps: 4000,
      speedMhz: 5600
    });

    const minimalSpecs = {
      kind: 'ram',
      capacityGb: 16,
      interface: 'DDR5',
      formFactor: 'SO-DIMM'
    };
    const minimal = await agent
      .post('/api/admin/products')
      .send(componentPayload({ specs: minimalSpecs }));
    expect(minimal.status).toBe(201);
    expect(minimal.body.specs).toEqual(minimalSpecs);

    const fetched = await agent.get(`/api/admin/products/${minimal.body.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.specs).toEqual(minimalSpecs);
  });

  it('rechaza valores numéricos inválidos en las especificaciones de Componente', async () => {
    const { app } = build();
    const agent = await login(app);

    const invalidSpecs = [
      { capacityGb: 0 },
      { readMbps: 0 },
      { readMbps: 1.5 },
      { writeMbps: -1 }
    ];

    for (const overrides of invalidSpecs) {
      const response = await agent
        .post('/api/admin/products')
        .send(
          componentPayload({
            specs: { ...componentPayload().specs, ...overrides }
          })
        );

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    }
  });

  it('edita especificaciones de Componente y conserva las existentes al editar otros campos', async () => {
    const { app } = build();
    const agent = await login(app);
    const created = await agent
      .post('/api/admin/products')
      .send(componentPayload());
    const id = created.body.id as string;

    const specs = {
      kind: 'ram',
      capacityGb: 32,
      interface: 'DDR5',
      formFactor: 'DIMM',
      speedMhz: 5600
    };
    const updatedSpecs = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 0, specs });
    expect(updatedSpecs.status).toBe(200);
    expect(updatedSpecs.body.specs).toEqual(specs);

    const renamed = await agent
      .patch(`/api/admin/products/${id}`)
      .send({ expectedVersion: 1, name: 'RAM Componente Renombrada' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.specs).toEqual(specs);
  });

  it('recalcula searchText al cambiar nombre, marca y palabras clave', async () => {
    const { app } = build();
    const agent = await login(app);

    const created = await createProduct(agent, {
      name: 'Portátil Búsqueda Inicial',
      brand: 'MarcaInicial',
      keywords: ['alfaunico', 'betainicial', 'gammaunico']
    });
    const id = created.body.id as string;

    const initialSearch = await agent.get(
      '/api/admin/products?q=alfaunico'
    );
    expect(initialSearch.body.items.map((item: Product) => item.id)).toContain(
      id
    );

    const updated = await agent
      .patch(`/api/admin/products/${id}`)
      .send({
        expectedVersion: 0,
        name: 'Portátil Búsqueda Nueva',
        brand: 'MarcaNueva',
        keywords: ['deltanueva', 'epsilonnueva', 'zetanueva']
      });
    expect(updated.status).toBe(200);
    expect(updated.body.version).toBe(1);

    const newName = await agent.get(
      '/api/admin/products?q=port%C3%A1til%20b%C3%BAsqueda%20nueva'
    );
    expect(newName.body.items.map((item: Product) => item.id)).toContain(
      id
    );

    const newBrand = await agent.get('/api/admin/products?q=marcanueva');
    expect(newBrand.body.items.map((item: Product) => item.id)).toContain(
      id
    );

    const newKeyword = await agent.get('/api/admin/products?q=deltanueva');
    expect(newKeyword.body.items.map((item: Product) => item.id)).toContain(
      id
    );

    const oldKeyword = await agent.get('/api/admin/products?q=alfaunico');
    expect(oldKeyword.body.items).toHaveLength(0);

    // La búsqueda pública usa el mismo índice actualizado.
    const publicSearch = await agent
      .get('/api/products?q=deltanueva')
      .expect(200);
    expect(publicSearch.body.items.map((item: Product) => item.id)).toContain(
      id
    );
  });
});
