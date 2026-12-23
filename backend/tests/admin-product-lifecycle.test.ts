import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Product, ProductImage } from '../src/schemas/product.js';
import type { User } from '../src/schemas/user.js';
import { LocalMediaStorage } from '../src/services/media-storage.js';
import { hashPassword } from '../src/services/password.js';
import { FakeRepository, ScriptedLlm } from './helpers.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';
import { InMemoryCatalogCategoryRepository } from './fakes-catalog-category.js';

const ORIGIN = 'http://localhost:4200';
const PASSWORD = 'lifecycle-password-123';
const ADMIN_ID = 'usr-11111111-1111-1111-1111-111111111111';
const USER_ID = 'usr-33333333-3333-3333-3333-333333333333';
const PNG_BYTES = Buffer.from('lifecycle-image-bytes');

const temporaryDirectories: string[] = [];
let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

class FailOnceStorage extends LocalMediaStorage {
  failNextDelete = false;

  override async delete(storageKey: string) {
    if (this.failNextDelete) {
      this.failNextDelete = false;
      const error = new Error('fallo de almacenamiento simulado') as Error & {
        code: string;
      };
      error.code = 'STORAGE_UNAVAILABLE';
      throw error;
    }

    return super.delete(storageKey);
  }
}

function makeUser(
  role: User['role'],
  email: string,
  userId: string
): User {
  return {
    email,
    userId,
    displayName: role === 'ADMIN' ? 'Admin Lifecycle' : 'User Lifecycle',
    passwordHash,
    role,
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'usr-00000000-0000-0000-0000-000000000000',
    updatedBy: 'usr-00000000-0000-0000-0000-000000000000',
    version: 0,
    entity: 'user'
  };
}

interface BuildOptions {
  repository?: FakeRepository;
  storageFactory?: (directory: string) => LocalMediaStorage;
}

async function build(options: BuildOptions = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'techstore-lifecycle-'));
  temporaryDirectories.push(directory);

  const repository = options.repository ?? new FakeRepository();
  const storage =
    options.storageFactory?.(directory) ?? new LocalMediaStorage(directory);
  const users = new InMemoryUserRepository([
    makeUser('ADMIN', 'admin@techstore.test', ADMIN_ID),
    makeUser('USER', 'user@techstore.test', USER_ID)
  ]);
  const sessions = new InMemorySessionRepository();
  const app = createApp({
    productRepository: repository,
    catalogCategoryRepository: new InMemoryCatalogCategoryRepository(),
    userRepository: users,
    sessionRepository: sessions,
    mediaStorage: storage,
    llmClient: new ScriptedLlm([]),
    healthCheck: async () => ({ status: 'ready', checks: {} }),
    allowedOrigin: ORIGIN,
    cookieOptions: { secure: false, ttlMs: 480 * 60 * 1000 }
  });

  return { app, directory, repository, storage };
}

type Agent = ReturnType<typeof request.agent>;

async function login(
  app: ReturnType<typeof createApp>,
  email = 'admin@techstore.test'
): Promise<Agent> {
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
    name: 'Portátil Lifecycle de Prueba',
    brand: 'TestBrand',
    price: 987,
    currency: 'USD',
    stock: 7,
    description:
      'Producto creado exclusivamente por la suite de ciclo de vida aislada.',
    keywords: ['lifecycle', 'prueba', 'laptop'],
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

async function createProduct(agent: Agent): Promise<string> {
  const response = await agent
    .post('/api/admin/products')
    .send(laptopPayload());

  expect(response.status).toBe(201);
  return response.body.id as string;
}

function imageFor(
  productId: string,
  imageId = 'img-lifecycle-1',
  storageKey = `products/${productId}/${imageId}.png`
): ProductImage {
  return {
    imageId,
    publicId: storageKey.replace(/\.png$/, ''),
    secureUrl: `/media/${storageKey}`,
    format: 'png',
    width: 1,
    height: 1,
    bytes: PNG_BYTES.length,
    storageKey,
    mimeType: 'image/png',
    sizeBytes: PNG_BYTES.length,
    isPrimary: true,
    position: 0
  };
}

async function attachImage(
  repository: FakeRepository,
  productId: string,
  image: ProductImage
): Promise<void> {
  const product = await repository.getById(productId, {
    scope: 'admin',
    includeDeleted: true
  });
  expect(product).not.toBeNull();

  await repository.updateImages(productId, [image], {
    expectedVersion: product?.version ?? 0,
    updatedAt: '2026-01-02T00:00:00.000Z',
    updatedBy: ADMIN_ID
  });
}

async function writeStorageFile(
  directory: string,
  storageKey: string
): Promise<void> {
  const filePath = path.join(directory, ...storageKey.split('/'));
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, PNG_BYTES);
}

async function deactivate(
  agent: Agent,
  id: string,
  expectedVersion: number
): Promise<void> {
  const response = await agent
    .delete(`/api/admin/products/${id}`)
    .send({ expectedVersion });
  expect(response.status).toBe(200);
}

describe('Ciclo de vida administrativo de productos', () => {
  it('reactiva un producto inactivo conservando datos, stock y galería', async () => {
    const { app, repository } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);
    const image = imageFor(id);

    await attachImage(repository, id, image);
    await deactivate(agent, id, 1);

    const restored = await agent
      .post(`/api/admin/products/${id}/reactivate`)
      .send({ expectedVersion: 2 });

    expect(restored.status).toBe(200);
    expect(restored.body).toMatchObject({
      id,
      isDeleted: false,
      stock: 7,
      version: 3
    });
    expect(restored.body).not.toHaveProperty('deletedAt');
    expect(restored.body.images).toHaveLength(1);

    const publicDetail = await request(app).get(`/api/products/${id}`);
    expect(publicDetail.status).toBe(200);

    const gallery = await agent.get(`/api/admin/products/${id}/images`);
    expect(gallery.status).toBe(200);
    expect(gallery.body.count).toBe(1);
  });

  it('rechaza reactivar un producto que ya está activo', async () => {
    const { app } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);

    const response = await agent
      .post(`/api/admin/products/${id}/reactivate`)
      .send({ expectedVersion: 0 });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CONFLICT');
    expect(response.body.details).toMatchObject({ reason: 'ALREADY_ACTIVE' });
  });

  it('rechaza reactivar con una versión obsoleta', async () => {
    const { app } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);
    await deactivate(agent, id, 0);

    const response = await agent
      .post(`/api/admin/products/${id}/reactivate`)
      .send({ expectedVersion: 0 });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CONFLICT');
    expect(response.body.details).toMatchObject({ reason: 'VERSION_CONFLICT' });
  });

  it('rechaza la eliminación definitiva de un producto activo', async () => {
    const { app, repository } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);

    const response = await agent
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 0, confirmation: id });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('CONFLICT');
    expect(response.body.details).toMatchObject({ reason: 'PRODUCT_ACTIVE' });

    expect(
      await repository.getById(id, { scope: 'admin', includeDeleted: true })
    ).not.toBeNull();
  });

  it('exige que la confirmación coincida con el identificador exacto', async () => {
    const { app, repository } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);
    await deactivate(agent, id, 0);

    const response = await agent
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 1, confirmation: 'confirmar' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.details).toMatchObject({
      reason: 'CONFIRMATION_MISMATCH'
    });

    const row = await repository.getById(id, {
      scope: 'admin',
      includeDeleted: true
    });
    expect(row?.isDeleted).toBe(true);
    expect(row?.purgeState).toBeUndefined();
  });

  it('elimina definitivamente un producto inactivo y sus archivos propios', async () => {
    const { app, repository, directory, storage } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);
    const image = imageFor(id);
    const key = image.storageKey as string;

    await writeStorageFile(directory, key);
    await attachImage(repository, id, image);
    await deactivate(agent, id, 1);
    expect(await storage.exists(key)).toBe(true);

    const response = await agent
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 2, confirmation: id });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      productId: id,
      purged: true,
      state: 'completed'
    });
    expect(response.body.files).toEqual([
      expect.objectContaining({ imageId: image.imageId, status: 'deleted' })
    ]);

    expect(await storage.exists(key)).toBe(false);
    expect(
      await repository.getById(id, { scope: 'admin', includeDeleted: true })
    ).toBeNull();

    const gallery = await agent.get(`/api/admin/products/${id}/images`);
    expect(gallery.status).toBe(404);
  });

  it('protege un archivo compartido con otro producto', async () => {
    const { app, repository, directory, storage } = await build();
    const agent = await login(app);
    const id = await createProduct(agent);
    const otherId = await createProduct(agent);
    const sharedKey = `products/${id}/img-shared.png`;
    const sharedImage = imageFor(id, 'img-shared');
    const referencingImage = imageFor(otherId, 'img-shared', sharedKey);

    await writeStorageFile(directory, sharedKey);
    await attachImage(repository, id, sharedImage);
    await attachImage(repository, otherId, referencingImage);
    await deactivate(agent, id, 1);

    const response = await agent
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 2, confirmation: id });

    expect(response.status).toBe(200);
    expect(response.body.files).toEqual([
      expect.objectContaining({
        status: 'preserved',
        reason: 'shared-reference',
        referencingProductIds: [otherId]
      })
    ]);
    expect(await storage.exists(sharedKey)).toBe(true);

    const otherGallery = await agent.get(
      `/api/admin/products/${otherId}/images`
    );
    expect(otherGallery.status).toBe(200);
    expect(otherGallery.body.count).toBe(1);
  });

  it('conserva la fila y permite reintentar tras un fallo parcial', async () => {
    const { app, repository, directory, storage } = await build({
      storageFactory: (target) => new FailOnceStorage(target)
    });
    const agent = await login(app);
    const id = await createProduct(agent);
    const image = imageFor(id);
    const key = image.storageKey as string;

    await writeStorageFile(directory, key);
    await attachImage(repository, id, image);
    await deactivate(agent, id, 1);

    (storage as FailOnceStorage).failNextDelete = true;

    const failed = await agent
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 2, confirmation: id });

    expect(failed.status).toBe(502);
    expect(failed.body.code).toBe('UPSTREAM_ERROR');

    const row = await repository.getById(id, {
      scope: 'admin',
      includeDeleted: true
    });
    expect(row?.purgeState).toBe('failed');
    expect(row?.purgeError).toContain('No se pudieron eliminar');

    const blockedReactivate = await agent
      .post(`/api/admin/products/${id}/reactivate`)
      .send({ expectedVersion: row?.version ?? 0 });

    expect(blockedReactivate.status).toBe(409);
    expect(blockedReactivate.body.details).toMatchObject({
      reason: 'PURGE_IN_PROGRESS'
    });

    const retried = await agent
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: row?.version ?? 0, confirmation: id });

    expect(retried.status).toBe(200);
    expect(retried.body).toMatchObject({ purged: true, state: 'completed' });
    expect(
      await repository.getById(id, { scope: 'admin', includeDeleted: true })
    ).toBeNull();
  });

  it('exige ADMIN para reactivar y purgar', async () => {
    const { app } = await build();
    const admin = await login(app);
    const id = await createProduct(admin);
    await deactivate(admin, id, 0);
    const user = await login(app, 'user@techstore.test');

    const reactivate = await user
      .post(`/api/admin/products/${id}/reactivate`)
      .send({ expectedVersion: 1 });
    expect(reactivate.status).toBe(403);

    const purge = await user
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 1, confirmation: id });
    expect(purge.status).toBe(403);

    const anonymous = await request(app)
      .delete(`/api/admin/products/${id}/permanent`)
      .send({ expectedVersion: 1, confirmation: id });
    expect(anonymous.status).toBe(401);
  });
});
