import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  ProductImagesCommittedError,
  ProductVersionConflictError,
  type ProductReadOptions,
  type UpdateImagesOptions
} from '../src/repositories/product.repository.js';
import type { Product, ProductImage } from '../src/schemas/product.js';
import type { User } from '../src/schemas/user.js';
import {
  LocalMediaStorage,
  type MediaDeleteResult,
  type StoredImageFile
} from '../src/services/media-storage.js';
import { MAX_IMAGE_BYTES } from '../src/services/image-validation.js';
import { hashPassword } from '../src/services/password.js';
import { FakeRepository } from './helpers.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';

const ORIGIN = 'http://localhost:4200';
const PASSWORD = 'f23-password-123';

// Fixtures sintéticas mínimas: el validador comprueba cabecera y dimensiones.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64'
);
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
  'base64'
);
const WEBP = Buffer.from(
  'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=',
  'base64'
);

const temporaryDirectories: string[] = [];
let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

function makeUser(
  role: User['role'],
  email: string,
  userId: string
): User {
  return {
    email,
    userId,
    displayName: role === 'ADMIN' ? 'Admin F23' : 'User F23',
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
  const directory = await mkdtemp(path.join(tmpdir(), 'techstore-f23-'));
  temporaryDirectories.push(directory);

  const repository = options.repository ?? new FakeRepository();
  const storage =
    options.storageFactory?.(directory) ?? new LocalMediaStorage(directory);
  const users = new InMemoryUserRepository([
    makeUser(
      'ADMIN',
      'admin@techstore.test',
      'usr-11111111-1111-1111-1111-111111111111'
    ),
    makeUser(
      'USER',
      'user@techstore.test',
      'usr-33333333-3333-3333-3333-333333333333'
    )
  ]);
  const sessions = new InMemorySessionRepository();

  const app = createApp({
    productRepository: repository,
    userRepository: users,
    sessionRepository: sessions,
    mediaStorage: storage,
    llmClient: {
      complete: async () => ({
        content: 'Respuesta de prueba F2.3.',
        toolCalls: []
      })
    },
    healthCheck: async () => ({
      status: 'ready',
      checks: { dynamodb: { status: 'up', table: 'TechStoreProducts' } }
    }),
    allowedOrigin: ORIGIN,
    cookieOptions: { secure: false, ttlMs: 480 * 60 * 1000 }
  });

  return { app, directory, repository, storage };
}

type Agent = ReturnType<typeof request.agent>;

async function login(
  app: ReturnType<typeof createApp>,
  email: string
): Promise<Agent> {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });

  expect(response.status).toBe(200);
  return agent;
}

async function loginAdmin(app: ReturnType<typeof createApp>): Promise<Agent> {
  return login(app, 'admin@techstore.test');
}

function sendImage(
  agent: Agent,
  productId: string,
  data: Buffer,
  filename = 'image.png',
  contentType = 'image/png'
) {
  return agent
    .post(`/api/admin/products/${productId}/images`)
    .attach('image', data, { filename, contentType });
}

function imageIdOf(response: request.Response): string {
  return (response.body as { image: { imageId: string } }).image.imageId;
}

function storageKeyOf(response: request.Response): string {
  return (response.body as { image: { storageKey: string } }).image.storageKey;
}

async function storedProduct(repository: FakeRepository): Promise<Product> {
  const product = await repository.getById('lap-001', { scope: 'admin' });

  if (!product) {
    throw new Error('Producto de prueba no encontrado.');
  }

  return product;
}

async function listFiles(root: string): Promise<string[]> {
  const files: string[] = [];

  async function walk(current: string): Promise<void> {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        await walk(fullPath);
      } else {
        files.push(fullPath);
      }
    }
  }

  await walk(root);
  return files;
}

function pngWithDimensions(width: number, height: number): Buffer {
  const buffer = Buffer.from(PNG);
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function uniquePng(index: number): Buffer {
  return Buffer.concat([PNG, Buffer.from([index])]);
}

function oversizedJpegBytes(): Buffer {
  const buffer = Buffer.alloc(MAX_IMAGE_BYTES + 1, 0xff);
  buffer[0] = 0xff;
  buffer[1] = 0xd8;
  buffer[2] = 0xff;
  return buffer;
}

class FailingUpdateRepository extends FakeRepository {
  failUpdates = false;

  override async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    if (this.failUpdates) {
      throw new Error('fallo de DynamoDB simulado');
    }

    return super.updateImages(id, images, options);
  }
}

class FailingSaveStorage extends LocalMediaStorage {
  override async save(): Promise<StoredImageFile> {
    throw new Error('fallo de disco simulado');
  }
}

class ConflictRepository extends FakeRepository {
  conflict = false;
  definitelyNotCommitted = true;

  override async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    if (this.conflict) {
      throw new ProductVersionConflictError({
        definitelyNotCommitted: this.definitelyNotCommitted
      });
    }

    return super.updateImages(id, images, options);
  }
}

class CommittedErrorRepository extends FakeRepository {
  commitThenThrow = false;
  throwWithImages: ProductImage[] | null = null;

  override async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    if (this.throwWithImages) {
      throw new ProductImagesCommittedError(id, this.throwWithImages);
    }

    const result = await super.updateImages(id, images, options);

    if (this.commitThenThrow) {
      throw new ProductImagesCommittedError(id, images);
    }

    return result;
  }
}

class AmbiguousAfterCommitRepository extends FakeRepository {
  throwAfterCommit = false;

  override async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    const result = await super.updateImages(id, images, options);

    if (this.throwAfterCommit) {
      throw new Error('respuesta perdida tras el commit');
    }

    return result;
  }
}

class FailingDeleteStorage extends LocalMediaStorage {
  constructor(
    root: string,
    private readonly mode: 'EACCES' | 'EPERM' | 'EBUSY' | 'INVALID'
  ) {
    super(root);
  }

  override async delete(): Promise<MediaDeleteResult> {
    if (this.mode === 'INVALID') {
      return undefined as unknown as MediaDeleteResult;
    }

    const error = new Error(`fallo de borrado simulado: ${this.mode}`) as
      NodeJS.ErrnoException;
    error.code = this.mode;
    throw error;
  }
}

type AmbiguousFailure =
  | 'generic'
  | 'conflict-ambiguous'
  | 'conflict-definitive';

type AmbiguousInspection = 'present' | 'null' | 'throw';

/**
 * Simula el resultado de `updateImages` y la lectura fuerte posterior.
 *
 * - `commitBeforeFailure`: la escritura se aplica y después se lanza el error,
 *   modelando una respuesta perdida tras el commit.
 * - `inspection`: controla qué devuelve la lectura fuerte cuando no hay commit.
 */
class AmbiguousRemovalRepository extends FakeRepository {
  failure: AmbiguousFailure | null = null;
  inspection: AmbiguousInspection = 'present';
  commitBeforeFailure = false;
  strongReads = 0;
  private inspectionActive = false;

  override async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    if (!this.failure) {
      return super.updateImages(id, images, options);
    }

    if (this.commitBeforeFailure) {
      await super.updateImages(id, images, options);
    }

    this.inspectionActive = true;

    if (this.failure === 'conflict-definitive') {
      throw new ProductVersionConflictError({
        definitelyNotCommitted: true
      });
    }

    if (this.failure === 'conflict-ambiguous') {
      throw new ProductVersionConflictError({
        definitelyNotCommitted: false
      });
    }

    throw new Error('fallo ambiguo simulado');
  }

  override async getById(
    id: string,
    options: ProductReadOptions = {}
  ): Promise<Product | null> {
    if (this.inspectionActive && options.consistentRead === true) {
      this.strongReads += 1;

      if (this.inspection === 'throw') {
        throw new Error('lectura fuerte fallida');
      }

      if (this.inspection === 'null') {
        return null;
      }
    }

    return super.getById(id, options);
  }
}

describe('F2.3 — imágenes de producto', () => {
  it('1. sube la imagen principal y la sirve desde /media/', async () => {
    const { app, directory, repository } = await build();
    const agent = await loginAdmin(app);

    const response = await sendImage(agent, 'lap-001', PNG);

    expect(response.status).toBe(201);
    expect(response.body.productId).toBe('lap-001');
    expect(response.body.count).toBe(1);
    expect(response.body.image).toMatchObject({
      isPrimary: true,
      position: 0,
      format: 'png',
      mimeType: 'image/png',
      width: 1,
      height: 1
    });
    expect(response.body.image.secureUrl).toMatch(
      /^\/media\/products\/lap-001\/img-/
    );
    expect(storageKeyOf(response)).toMatch(/^products\/lap-001\/img-/);
    expect(storageKeyOf(response)).not.toMatch(/^[A-Za-z]:/);
    expect(response.body.image.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(await listFiles(directory)).toHaveLength(1);

    const media = await request(app).get(response.body.image.secureUrl);
    expect(media.status).toBe(200);
    expect(media.headers['content-type']).toContain('image/png');

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.status).toBe(200);
    expect(gallery.body.count).toBe(1);
    expect(gallery.body.images[0].imageId).toBe(imageIdOf(response));

    const stored = await repository.getById('lap-001', { scope: 'admin' });
    expect(stored?.images).toHaveLength(1);
  });

  it('2. reemplaza la imagen principal', async () => {
    const { app } = await build();
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(agent, 'lap-001', JPEG, 'foto.jpg', 'image/jpeg');

    expect(first.body.image.isPrimary).toBe(true);
    expect(second.body.image.isPrimary).toBe(false);

    const patched = await agent.patch(
      `/api/admin/products/lap-001/images/${imageIdOf(second)}/primary`
    );

    expect(patched.status).toBe(200);
    expect(patched.body.image.isPrimary).toBe(true);
    expect(
      (patched.body.images as Array<{ isPrimary: boolean }>).filter(
        (image) => image.isPrimary
      )
    ).toHaveLength(1);
    expect(
      (
        patched.body.images as Array<{ imageId: string; isPrimary: boolean }>
      ).find((image) => image.imageId === imageIdOf(first))?.isPrimary
    ).toBe(false);

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(
      (
        gallery.body.images as Array<{ imageId: string; isPrimary: boolean }>
      ).find((image) => image.imageId === imageIdOf(second))?.isPrimary
    ).toBe(true);
  });

  it('3. agrega varias imágenes y conserva posiciones', async () => {
    const { app } = await build();
    const agent = await loginAdmin(app);

    const fixtures = [
      { data: PNG, type: 'image/png' },
      { data: JPEG, type: 'image/jpeg' },
      { data: WEBP, type: 'image/webp' },
      { data: uniquePng(4), type: 'image/png' }
    ];

    for (const [index, fixture] of fixtures.entries()) {
      const response = await sendImage(
        agent,
        'lap-001',
        fixture.data,
        `foto-${index}`,
        fixture.type
      );

      expect(response.status).toBe(201);
      expect(response.body.image.position).toBe(index);
    }

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.status).toBe(200);
    expect(gallery.body.count).toBe(4);
    expect(
      (gallery.body.images as Array<{ position: number }>).map(
        (image) => image.position
      )
    ).toEqual([0, 1, 2, 3]);
    expect(
      (gallery.body.images as Array<{ isPrimary: boolean }>).filter(
        (image) => image.isPrimary
      )
    ).toHaveLength(1);
  });

  it('4. consulta la galería de un producto', async () => {
    const { app } = await build();
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', WEBP, 'foto.webp', 'image/webp');
    const response = await agent.get('/api/admin/products/lap-001/images');

    expect(response.status).toBe(200);
    expect(response.body.productId).toBe('lap-001');
    expect(response.body.count).toBe(1);
    expect(response.body.images[0]).toMatchObject({
      imageId: imageIdOf(uploaded),
      isPrimary: true,
      position: 0,
      format: 'webp',
      mimeType: 'image/webp'
    });
  });

  it('5. elimina una imagen individual y su archivo', async () => {
    const { app, directory } = await build();
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(agent, 'lap-001', JPEG, 'foto.jpg', 'image/jpeg');

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(second)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.galleryRemoved).toBe(true);
    expect(removed.body.removedImageId).toBe(imageIdOf(second));
    expect(removed.body.count).toBe(1);
    expect(removed.body.file).toEqual({
      status: 'deleted',
      storageKey: storageKeyOf(second)
    });
    expect(await listFiles(directory)).toHaveLength(1);

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(
      (gallery.body.images as Array<{ imageId: string }>).map(
        (image) => image.imageId
      )
    ).toEqual([imageIdOf(first)]);
  });

  it('5b. al eliminar la principal promueve la siguiente', async () => {
    const { app } = await build();
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(agent, 'lap-001', JPEG, 'foto.jpg', 'image/jpeg');

    await agent.delete(`/api/admin/products/lap-001/images/${imageIdOf(first)}`);

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.body.count).toBe(1);
    expect(gallery.body.images[0]).toMatchObject({
      imageId: imageIdOf(second),
      isPrimary: true,
      position: 0
    });
  });

  it('6. aísla las galerías entre productos', async () => {
    const { app, storage } = await build();
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(agent, 'lap-002', JPEG, 'foto.jpg', 'image/jpeg');

    await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(first)}`
    );

    const gallery = await agent.get('/api/admin/products/lap-002/images');
    expect(gallery.status).toBe(200);
    expect(gallery.body.count).toBe(1);
    expect(gallery.body.images[0].imageId).toBe(imageIdOf(second));
    expect(await storage.exists(storageKeyOf(first))).toBe(false);
    expect(await storage.exists(storageKeyOf(second))).toBe(true);
  });

  it('7. rechaza formatos, dimensiones y tamaños inválidos', async () => {
    const { app, directory } = await build();
    const agent = await loginAdmin(app);

    const invalidFormat = await sendImage(
      agent,
      'lap-001',
      Buffer.from('no es una imagen'),
      'falsa.png',
      'image/png'
    );
    expect(invalidFormat.status).toBe(400);
    expect(invalidFormat.body.code).toBe('VALIDATION_ERROR');

    const hugeDimensions = await sendImage(
      agent,
      'lap-001',
      pngWithDimensions(5000, 5000),
      'grande.png',
      'image/png'
    );
    expect(hugeDimensions.status).toBe(400);
    expect(hugeDimensions.body.code).toBe('VALIDATION_ERROR');

    const tooLarge = await sendImage(
      agent,
      'lap-001',
      oversizedJpegBytes(),
      'pesada.jpg',
      'image/jpeg'
    );
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.code).toBe('VALIDATION_ERROR');

    const missing = await agent.post('/api/admin/products/lap-001/images');
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe('VALIDATION_ERROR');

    expect(await listFiles(directory)).toHaveLength(0);
    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.body.count).toBe(0);
  });

  it('7b. valida el contenido real y no el MIME declarado', async () => {
    const { app } = await build();
    const agent = await loginAdmin(app);

    const response = await sendImage(
      agent,
      'lap-001',
      PNG,
      'foto.jpg',
      'image/jpeg'
    );

    expect(response.status).toBe(201);
    expect(response.body.image.format).toBe('png');
    expect(response.body.image.mimeType).toBe('image/png');
  });

  it('8. exige ADMIN y rechaza a USER', async () => {
    const { app } = await build();
    const admin = await loginAdmin(app);
    const uploaded = await sendImage(admin, 'lap-001', PNG);

    const user = await login(app, 'user@techstore.test');
    const gallery = await user.get('/api/admin/products/lap-001/images');
    expect(gallery.status).toBe(403);

    const post = await sendImage(user, 'lap-001', JPEG, 'foto.jpg', 'image/jpeg');
    expect(post.status).toBe(403);

    const patch = await user.patch(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}/primary`
    );
    expect(patch.status).toBe(403);

    const remove = await user.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );
    expect(remove.status).toBe(403);

    const anonymous = await request(app).get(
      '/api/admin/products/lap-001/images'
    );
    expect(anonymous.status).toBe(401);

    const badOrigin = await admin
      .post('/api/admin/products/lap-001/images')
      .set('Origin', 'http://evil.test')
      .attach('image', PNG, { filename: 'x.png', contentType: 'image/png' });
    expect(badOrigin.status).toBe(403);
  });

  it('9. permite administrar la galería de un producto inactivo', async () => {
    const { app, repository, directory, storage } = await build();
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);

    repository.markDeleted(
      'lap-001',
      '2026-12-06T00:00:00.000Z',
      'usr-11111111-1111-1111-1111-111111111111'
    );

    const commercial = await request(app).get('/api/products/lap-001');
    expect(commercial.status).toBe(404);

    const adminGallery = await agent.get('/api/admin/products/lap-001/images');
    expect(adminGallery.status).toBe(200);
    expect(adminGallery.body.count).toBe(1);

    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
    expect(await listFiles(directory)).toHaveLength(1);

    // TECHSTORE-PRODUCT-LIFECYCLE-01: la galería sigue siendo editable en
    // productos inactivos para poder corregirla antes de reactivarlos.
    const post = await sendImage(agent, 'lap-001', JPEG, 'foto.jpg', 'image/jpeg');
    expect(post.status).toBe(201);
    expect(post.body.count).toBe(2);
    expect(await listFiles(directory)).toHaveLength(2);

    const remove = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );
    expect(remove.status).toBe(200);
    expect(await listFiles(directory)).toHaveLength(1);
  });

  it('10. mantiene catálogo y chatbot con galería', async () => {
    const { app } = await build();
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);

    const product = await request(app).get('/api/products/lap-001');
    expect(product.status).toBe(200);
    expect(product.body.images).toHaveLength(1);
    expect(product.body.images[0]).toMatchObject({
      isPrimary: true,
      secureUrl: uploaded.body.image.secureUrl
    });
    expect(product.body).not.toHaveProperty('isDeleted');
    expect(product.body.images[0]).not.toHaveProperty('storageKey');
    expect(product.body.images[0]).not.toHaveProperty('sha256');

    const list = await request(app).get('/api/products?limit=5');
    expect(list.status).toBe(200);
    expect(list.body.count).toBeGreaterThan(0);

    const chat = await request(app)
      .post('/api/chat')
      .send({ message: 'Hola' });
    expect(chat.status).toBe(200);
    expect(typeof chat.body.message).toBe('string');
  });
});

describe('F2.3 — integridad de archivos y commits confirmados', () => {
  it('C2. informa already-absent si el archivo ya no existía', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, storage } = await build();
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    await storage.delete(storageKeyOf(uploaded));

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.galleryRemoved).toBe(true);
    expect(removed.body.file).toEqual({
      status: 'already-absent',
      storageKey: storageKeyOf(uploaded)
    });
  });

  it('C3/C10. conserva una clave compartida y la borra al retirar la última referencia', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, repository, storage } = await build();
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(
      agent,
      'lap-001',
      JPEG,
      'foto.jpg',
      'image/jpeg'
    );

    const stored = await storedProduct(repository);
    const secondKey = storageKeyOf(second);
    const firstImage = stored.images?.find(
      (image) => image.imageId === imageIdOf(first)
    );

    if (!firstImage) {
      throw new Error('Imagen esperada.');
    }

    firstImage.storageKey = secondKey;

    const removedFirst = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(first)}`
    );

    expect(removedFirst.status).toBe(200);
    expect(removedFirst.body.file).toEqual({
      status: 'preserved',
      reason: 'shared-reference',
      storageKey: secondKey,
      referencingImageIds: [imageIdOf(second)]
    });
    expect(await storage.exists(secondKey)).toBe(true);

    const removedSecond = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(second)}`
    );

    expect(removedSecond.status).toBe(200);
    expect(removedSecond.body.file).toEqual({
      status: 'deleted',
      storageKey: secondKey
    });
    expect(await storage.exists(secondKey)).toBe(false);
  });

  it('C4. conserva una clave que no corresponde a la imagen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, repository, storage } = await build();
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    const stored = await storedProduct(repository);
    const image = stored.images?.[0];

    if (!image) {
      throw new Error('Imagen esperada.');
    }

    const originalKey = image.storageKey;
    image.storageKey = 'products/lap-001/otra-imagen.png';

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.file).toEqual({
      status: 'preserved',
      reason: 'invalid-key',
      storageKey: 'products/lap-001/otra-imagen.png'
    });
    expect(originalKey).toBeDefined();
    expect(await storage.exists(originalKey!)).toBe(true);
  });

  it('C5. no opera si la imagen heredada no tiene storageKey', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, repository, storage } = await build();
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    const stored = await storedProduct(repository);
    const image = stored.images?.[0];

    if (!image) {
      throw new Error('Imagen esperada.');
    }

    const originalKey = image.storageKey;
    delete image.storageKey;

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.file).toEqual({
      status: 'not-applicable',
      reason: 'missing-storage-key'
    });
    expect(await storage.exists(originalKey!)).toBe(true);
  });

  it.each(['EACCES', 'EPERM', 'EBUSY'] as const)(
    'C6. informa delete-failed ante %s y conserva el archivo',
    async (code) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { app, storage } = await build({
        storageFactory: (directory) => new FailingDeleteStorage(directory, code)
      });
      const agent = await loginAdmin(app);

      const uploaded = await sendImage(agent, 'lap-001', PNG);
      const removed = await agent.delete(
        `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
      );

      expect(removed.status).toBe(200);
      expect(removed.body.file).toEqual({
        status: 'delete-failed',
        storageKey: storageKeyOf(uploaded),
        errorCode: code,
        orphanPossible: true
      });
      expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
    }
  );

  it('C6b. informa delete-failed ante un retorno inválido de delete', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, storage } = await build({
      storageFactory: (directory) =>
        new FailingDeleteStorage(directory, 'INVALID')
    });
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.file).toEqual({
      status: 'delete-failed',
      storageKey: storageKeyOf(uploaded),
      errorCode: 'INVALID_DELETE_RESULT',
      orphanPossible: true
    });
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
  });

  it('C7. trata ProductImagesCommittedError en eliminación como commit confirmado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    repository.commitThenThrow = true;

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.galleryRemoved).toBe(true);
    expect(removed.body.count).toBe(0);
    expect(removed.body.file).toEqual({
      status: 'deleted',
      storageKey: storageKeyOf(uploaded)
    });
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(false);
  });

  it('C8. respeta la referencia compartida al eliminar con ProductImagesCommittedError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(
      agent,
      'lap-001',
      JPEG,
      'foto.jpg',
      'image/jpeg'
    );

    const stored = await storedProduct(repository);
    const secondKey = storageKeyOf(second);
    const firstImage = stored.images?.find(
      (image) => image.imageId === imageIdOf(first)
    );

    if (!firstImage) {
      throw new Error('Imagen esperada.');
    }

    firstImage.storageKey = secondKey;
    repository.commitThenThrow = true;

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(first)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.file).toEqual({
      status: 'preserved',
      reason: 'shared-reference',
      storageKey: secondKey,
      referencingImageIds: [imageIdOf(second)]
    });
    expect(await storage.exists(secondKey)).toBe(true);
  });

  it('C9. rechaza una galería confirmada que aún contiene el objetivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    const stored = await storedProduct(repository);
    repository.throwWithImages = stored.images ?? [];

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(500);
    expect(removed.body.galleryRemoved).toBeUndefined();
    expect(removed.body.file).toBeUndefined();
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
  });

  it('U1. trata ProductImagesCommittedError en subida como commit confirmado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    repository.commitThenThrow = true;
    const response = await sendImage(agent, 'lap-001', PNG);

    expect(response.status).toBe(201);
    expect(response.body.count).toBe(1);
    expect(response.body.image.imageId).toBe(imageIdOf(response));
    expect(await storage.exists(storageKeyOf(response))).toBe(true);
  });

  it('U2. falla si el commit no contiene la nueva imagen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app, directory } = await build({ repository });
    const agent = await loginAdmin(app);

    repository.throwWithImages = [];
    const response = await sendImage(agent, 'lap-001', PNG);

    expect(response.status).toBe(500);
    expect(await listFiles(directory)).toHaveLength(1);
  });

  it('P1. trata ProductImagesCommittedError en setPrimary como commit confirmado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app } = await build({ repository });
    const agent = await loginAdmin(app);

    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(
      agent,
      'lap-001',
      JPEG,
      'foto.jpg',
      'image/jpeg'
    );
    repository.commitThenThrow = true;

    const patched = await agent.patch(
      `/api/admin/products/lap-001/images/${imageIdOf(second)}/primary`
    );

    expect(patched.status).toBe(200);
    expect(patched.body.image).toMatchObject({
      imageId: imageIdOf(second),
      isPrimary: true
    });
    expect(
      (patched.body.images as Array<{ imageId: string; isPrimary: boolean }>)
        .find((image) => image.imageId === imageIdOf(first))
        ?.isPrimary
    ).toBe(false);
  });

  it('P2. falla si el commit de setPrimary no contiene el objetivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new CommittedErrorRepository();
    const { app } = await build({ repository });
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    repository.throwWithImages = [];

    const patched = await agent.patch(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}/primary`
    );

    expect(patched.status).toBe(500);
  });
});

describe('F2.3-R1 — DELETE ambiguo con lectura fuerte', () => {
  async function buildRemovalApp() {
    const repository = new AmbiguousRemovalRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    return { app, agent, storage, repository };
  }

  it('G1. error genérico tras commit y galería sin imagen produce 200 y borra', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { agent, storage, repository } = await buildRemovalApp();
    const uploaded = await sendImage(agent, 'lap-001', PNG);

    repository.failure = 'generic';
    repository.commitBeforeFailure = true;

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.galleryRemoved).toBe(true);
    expect(removed.body.count).toBe(0);
    expect(removed.body.file).toEqual({
      status: 'deleted',
      storageKey: storageKeyOf(uploaded)
    });
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(false);
    expect(repository.strongReads).toBe(1);
  });

  it('G2. error genérico sin commit y galería con imagen produce 500 y conserva', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { agent, storage, repository } = await buildRemovalApp();
    const uploaded = await sendImage(agent, 'lap-001', PNG);

    repository.failure = 'generic';
    repository.inspection = 'present';

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(500);
    expect(removed.body.code).toBe('INTERNAL_ERROR');
    expect(removed.body.galleryRemoved).toBeUndefined();
    expect(removed.body.file).toBeUndefined();
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
    expect(repository.strongReads).toBe(1);
  });

  it.each(['throw', 'null'] as const)(
    'G3/G4. error genérico con lectura fuerte %s produce 500 y conserva',
    async (inspection) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { agent, storage, repository } = await buildRemovalApp();
      const uploaded = await sendImage(agent, 'lap-001', PNG);

      repository.failure = 'generic';
      repository.inspection = inspection;

      const removed = await agent.delete(
        `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
      );

      expect(removed.status).toBe(500);
      expect(removed.body.code).toBe('INTERNAL_ERROR');
      expect(removed.body.galleryRemoved).toBeUndefined();
      expect(removed.body.file).toBeUndefined();
      expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
      expect(repository.strongReads).toBe(1);
    }
  );

  it('P1. conflicto ambiguo tras commit y galería sin imagen produce 200 y borra', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { agent, storage, repository } = await buildRemovalApp();
    const uploaded = await sendImage(agent, 'lap-001', PNG);

    repository.failure = 'conflict-ambiguous';
    repository.commitBeforeFailure = true;

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.galleryRemoved).toBe(true);
    expect(removed.body.count).toBe(0);
    expect(removed.body.file).toEqual({
      status: 'deleted',
      storageKey: storageKeyOf(uploaded)
    });
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(false);
    expect(repository.strongReads).toBe(1);
  });

  it('P2. conflicto ambiguo sin commit y galería con imagen produce 409 y conserva', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { agent, storage, repository } = await buildRemovalApp();
    const uploaded = await sendImage(agent, 'lap-001', PNG);

    repository.failure = 'conflict-ambiguous';
    repository.inspection = 'present';

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(409);
    expect(removed.body.code).toBe('CONFLICT');
    expect(removed.body.galleryRemoved).toBeUndefined();
    expect(removed.body.file).toBeUndefined();
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
    expect(repository.strongReads).toBe(1);
  });

  it.each(['throw', 'null'] as const)(
    'P3/P4. conflicto ambiguo con lectura fuerte %s produce 409 y conserva',
    async (inspection) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { agent, storage, repository } = await buildRemovalApp();
      const uploaded = await sendImage(agent, 'lap-001', PNG);

      repository.failure = 'conflict-ambiguous';
      repository.inspection = inspection;

      const removed = await agent.delete(
        `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
      );

      expect(removed.status).toBe(409);
      expect(removed.body.code).toBe('CONFLICT');
      expect(removed.body.galleryRemoved).toBeUndefined();
      expect(removed.body.file).toBeUndefined();
      expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
      expect(repository.strongReads).toBe(1);
    }
  );

  it('P5. conflicto definitivo no ejecuta lectura fuerte ni borra', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { agent, storage, repository } = await buildRemovalApp();
    const uploaded = await sendImage(agent, 'lap-001', PNG);

    repository.failure = 'conflict-definitive';

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(removed.status).toBe(409);
    expect(removed.body.code).toBe('CONFLICT');
    expect(removed.body.file).toBeUndefined();
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
    expect(repository.strongReads).toBe(0);
  });

  it('O1. conflicto ambiguo con clave compartida conserva el archivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { agent, storage, repository } = await buildRemovalApp();
    const first = await sendImage(agent, 'lap-001', PNG);
    const second = await sendImage(
      agent,
      'lap-001',
      JPEG,
      'foto.jpg',
      'image/jpeg'
    );

    const stored = await storedProduct(repository);
    const secondKey = storageKeyOf(second);
    const firstImage = stored.images?.find(
      (image) => image.imageId === imageIdOf(first)
    );

    if (!firstImage) {
      throw new Error('Imagen esperada.');
    }

    firstImage.storageKey = secondKey;
    repository.failure = 'generic';
    repository.commitBeforeFailure = true;

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(first)}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body.galleryRemoved).toBe(true);
    expect(removed.body.file).toEqual({
      status: 'preserved',
      reason: 'shared-reference',
      storageKey: secondKey,
      referencingImageIds: [imageIdOf(second)]
    });
    expect(await storage.exists(secondKey)).toBe(true);
    expect(repository.strongReads).toBe(1);
  });
});

describe('F2.3 — fallos de escritura y limpieza', () => {
  it('F1a. elimina el archivo solo ante conflicto definitivo sin commit observado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new ConflictRepository();
    const { app, directory, repository: repo } = await build({ repository });
    const agent = await loginAdmin(app);

    repository.conflict = true;
    repository.definitelyNotCommitted = true;

    const response = await sendImage(agent, 'lap-001', PNG);
    expect(response.status).toBe(409);

    expect(await listFiles(directory)).toHaveLength(0);
    const stored = await repo.getById('lap-001', { scope: 'admin' });
    expect(stored?.images ?? []).toHaveLength(0);
  });

  it('F1b. conserva el archivo ante un error ambiguo de subida', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new FailingUpdateRepository();
    const { app, directory, repository: repo } = await build({ repository });
    const agent = await loginAdmin(app);

    repository.failUpdates = true;

    const response = await sendImage(agent, 'lap-001', PNG);
    expect(response.status).toBe(500);
    expect(await listFiles(directory)).toHaveLength(1);

    const stored = await repo.getById('lap-001', { scope: 'admin' });
    expect(stored?.images ?? []).toHaveLength(0);
  });

  it('F2. si falla DynamoDB al eliminar, conserva el archivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new FailingUpdateRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    repository.failUpdates = true;

    const response = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );
    expect(response.status).toBe(500);
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.body.count).toBe(1);
  });

  it('F2b. ante conflicto definitivo al eliminar, conserva el archivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const repository = new ConflictRepository();
    const { app, storage } = await build({ repository });
    const agent = await loginAdmin(app);

    const uploaded = await sendImage(agent, 'lap-001', PNG);
    repository.conflict = true;
    repository.definitelyNotCommitted = true;

    const response = await agent.delete(
      `/api/admin/products/lap-001/images/${imageIdOf(uploaded)}`
    );

    expect(response.status).toBe(409);
    expect(response.body.file).toBeUndefined();
    expect(await storage.exists(storageKeyOf(uploaded))).toBe(true);
  });

  it('F3. si falla el almacenamiento, no actualiza DynamoDB', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { app, repository } = await build({
      storageFactory: (directory) => new FailingSaveStorage(directory)
    });
    const agent = await loginAdmin(app);

    const response = await sendImage(agent, 'lap-001', PNG);
    expect(response.status).toBe(500);

    const stored = await repository.getById('lap-001', { scope: 'admin' });
    expect(stored?.images ?? []).toHaveLength(0);
  });
});
