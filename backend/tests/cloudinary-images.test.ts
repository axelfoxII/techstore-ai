import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  ProductVersionConflictError,
  type UpdateImagesOptions
} from '../src/repositories/product.repository.js';
import type { Product, ProductImage } from '../src/schemas/product.js';
import type { User } from '../src/schemas/user.js';
import {
  CloudinaryMediaStorage,
  cloudinaryPublicIdFor
} from '../src/services/cloudinary-storage.js';
import { MAX_IMAGE_BYTES } from '../src/services/image-validation.js';
import { hashPassword } from '../src/services/password.js';
import { FakeCloudinaryApi, PNG } from './cloudinary-fake.js';
import { FakeRepository } from './helpers.js';
import {
  InMemorySessionRepository,
  InMemoryUserRepository
} from './fakes.js';

const ORIGIN = 'http://localhost:4200';
const PASSWORD = 'cloudinary-01-password';
const SETTINGS = {
  cloudName: 'demo-cloud',
  apiKey: 'demo-key',
  apiSecret: 'demo-secret'
};

let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeUser(
  role: User['role'],
  email: string,
  userId: string
): User {
  return {
    email,
    userId,
    displayName: role === 'ADMIN' ? 'Admin Cloudinary' : 'User Cloudinary',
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
  storage?: CloudinaryMediaStorage;
  api?: FakeCloudinaryApi;
}

function build(options: BuildOptions = {}) {
  const api = options.api ?? new FakeCloudinaryApi();
  const storage =
    options.storage ?? new CloudinaryMediaStorage(SETTINGS, api);
  const repository = options.repository ?? new FakeRepository();

  const app = createApp({
    productRepository: repository,
    userRepository: new InMemoryUserRepository([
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
    ]),
    sessionRepository: new InMemorySessionRepository(),
    mediaStorage: storage,
    llmClient: {
      complete: async () => ({
        content: 'Respuesta de prueba Cloudinary.',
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

  return { app, api, repository, storage };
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

function loginAdmin(app: ReturnType<typeof createApp>): Promise<Agent> {
  return login(app, 'admin@techstore.test');
}

function uploadImage(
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

function uniquePng(index: number): Buffer {
  return Buffer.concat([PNG, Buffer.from([index])]);
}

function oversizedJpeg(): Buffer {
  const buffer = Buffer.alloc(MAX_IMAGE_BYTES + 1, 0xff);
  buffer[0] = 0xff;
  buffer[1] = 0xd8;
  buffer[2] = 0xff;
  return buffer;
}

async function storedProduct(
  repository: FakeRepository,
  id = 'lap-001'
): Promise<Product> {
  const product = await repository.getById(id, { scope: 'admin' });

  if (!product) {
    throw new Error('Producto de prueba no encontrado.');
  }

  return product;
}

class ConflictOnReplaceRepository extends FakeRepository {
  failNextUpdate = false;

  override async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    if (this.failNextUpdate) {
      this.failNextUpdate = false;
      throw new ProductVersionConflictError({ definitelyNotCommitted: true });
    }

    return super.updateImages(id, images, options);
  }
}

describe('TECHSTORE-CLOUDINARY-01 — galería administrativa sobre Cloudinary', () => {
  it('rechaza la subida sin sesión antes de tocar Cloudinary', async () => {
    const { app, api } = build();

    const anonymous = await request(app)
      .post('/api/admin/products/lap-001/images')
      .attach('image', PNG, { filename: 'image.png', contentType: 'image/png' });

    expect(anonymous.status).toBe(401);
    expect(api.uploads).toHaveLength(0);

    const agent = await login(app, 'user@techstore.test');
    const asUser = await uploadImage(agent, 'lap-001', PNG);

    expect(asUser.status).toBe(403);
    expect(api.uploads).toHaveLength(0);
  });

  it('sube, asocia y lee la imagen con su URL remota', async () => {
    const { app, api, repository } = build();
    const agent = await loginAdmin(app);

    const created = await uploadImage(agent, 'lap-001', uniquePng(1));

    expect(created.status).toBe(201);
    const image = created.body.image as {
      imageId: string;
      publicId: string;
      storageKey: string;
      secureUrl: string;
      resourceVersion?: number;
    };
    const expectedKey = cloudinaryPublicIdFor('lap-001', image.imageId);

    expect(image.storageKey).toBe(expectedKey);
    expect(image.publicId).toBe(expectedKey);
    expect(image.secureUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);
    expect(image.resourceVersion).toBe(7);
    expect(api.uploads).toHaveLength(1);

    const product = await storedProduct(repository);
    expect(product.images).toEqual([
      expect.objectContaining({
        imageId: image.imageId,
        storageKey: expectedKey,
        secureUrl: image.secureUrl,
        isPrimary: true
      })
    ]);

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.status).toBe(200);
    expect(gallery.body.count).toBe(1);
    expect(gallery.body.images[0]).toMatchObject({
      imageId: image.imageId,
      secureUrl: image.secureUrl
    });
  });

  it('reemplaza una imagen y borra el recurso remoto anterior', async () => {
    const { app, api } = build();
    const agent = await loginAdmin(app);

    const first = await uploadImage(agent, 'lap-001', uniquePng(1));
    const second = await uploadImage(agent, 'lap-001', uniquePng(2));
    const firstImage = first.body.image as {
      imageId: string;
      storageKey: string;
      isPrimary: boolean;
    };
    const secondImage = second.body.image as { imageId: string };

    const replaced = await agent
      .put(`/api/admin/products/lap-001/images/${firstImage.imageId}`)
      .attach('image', uniquePng(3), {
        filename: 'replacement.png',
        contentType: 'image/png'
      });

    expect(replaced.status).toBe(200);
    const replacement = replaced.body.image as {
      imageId: string;
      storageKey: string;
      isPrimary: boolean;
      position: number;
    };

    expect(replacement.imageId).not.toBe(firstImage.imageId);
    expect(replacement.storageKey).toBe(
      cloudinaryPublicIdFor('lap-001', replacement.imageId)
    );
    expect(replacement.isPrimary).toBe(true);
    expect(replacement.position).toBe(0);
    expect(
      (replaced.body.images as Array<{ imageId: string }>).map(
        (image) => image.imageId
      )
    ).toEqual([replacement.imageId, secondImage.imageId]);

    expect(api.destroyed.map((entry) => entry.publicId)).toContain(
      firstImage.storageKey
    );
  });

  it('elimina una imagen de la galería y su recurso remoto', async () => {
    const { app, api, repository } = build();
    const agent = await loginAdmin(app);

    const created = await uploadImage(agent, 'lap-001', uniquePng(1));
    const image = created.body.image as {
      imageId: string;
      storageKey: string;
    };

    const removed = await agent.delete(
      `/api/admin/products/lap-001/images/${image.imageId}`
    );

    expect(removed.status).toBe(200);
    expect(removed.body).toMatchObject({
      galleryRemoved: true,
      removedImageId: image.imageId,
      count: 0,
      file: { status: 'deleted', storageKey: image.storageKey }
    });
    expect(api.destroyed.map((entry) => entry.publicId)).toContain(
      image.storageKey
    );
    expect((await storedProduct(repository)).images ?? []).toHaveLength(0);
  });

  it('la eliminación lógica del producto conserva las imágenes remotas', async () => {
    const { app, api, repository } = build();
    const agent = await loginAdmin(app);

    const created = await uploadImage(agent, 'lap-001', uniquePng(1));
    const image = created.body.image as { storageKey: string };

    const deleted = await agent
      .delete('/api/admin/products/lap-001')
      .send({ expectedVersion: 1 });

    expect(deleted.status).toBe(200);
    expect(deleted.body).toMatchObject({ id: 'lap-001', isDeleted: true });

    const product = await storedProduct(repository);
    expect(product.images?.[0]?.storageKey).toBe(image.storageKey);
    expect(api.destroyed).toHaveLength(0);

    const gallery = await agent.get('/api/admin/products/lap-001/images');
    expect(gallery.body.images[0].storageKey).toBe(image.storageKey);
  });

  it('rechaza contenido inválido y archivos sobredimensionados sin subir nada', async () => {
    const { app, api } = build();
    const agent = await loginAdmin(app);

    const fake = await uploadImage(agent, 'lap-001', Buffer.from('no soy una imagen'));
    expect(fake.status).toBe(400);
    expect(fake.body.code).toBe('VALIDATION_ERROR');

    const oversized = await uploadImage(agent, 'lap-001', oversizedJpeg());
    expect(oversized.status).toBe(400);
    expect(oversized.body.code).toBe('VALIDATION_ERROR');

    expect(api.uploads).toHaveLength(0);
  });

  it('impone el máximo de 8 imágenes por producto', async () => {
    const { app, api } = build();
    const agent = await loginAdmin(app);

    for (let index = 0; index < 8; index += 1) {
      const response = await uploadImage(agent, 'lap-001', uniquePng(index));
      expect(response.status).toBe(201);
    }

    const overflow = await uploadImage(agent, 'lap-001', uniquePng(8));

    expect(overflow.status).toBe(409);
    expect(overflow.body.code).toBe('CONFLICT');
    expect(api.uploads).toHaveLength(8);
  });

  it('devuelve 502 y no asocia la imagen si Cloudinary falla', async () => {
    const api = new FakeCloudinaryApi({ uploadError: new Error('ECONNRESET') });
    const { app, repository } = build({ api });
    const agent = await loginAdmin(app);

    const response = await uploadImage(agent, 'lap-001', uniquePng(1));

    expect(response.status).toBe(502);
    expect(response.body.code).toBe('UPSTREAM_ERROR');
    expect((await storedProduct(repository)).images ?? []).toHaveLength(0);
  });

  it('devuelve 502 ante una respuesta incompleta de Cloudinary', async () => {
    const api = new FakeCloudinaryApi({
      uploadResult: { public_id: cloudinaryPublicIdFor('lap-001', 'img-x') }
    });
    const { app, repository } = build({ api });
    const agent = await loginAdmin(app);

    const response = await uploadImage(agent, 'lap-001', uniquePng(1));

    expect(response.status).toBe(502);
    expect(response.body.code).toBe('UPSTREAM_ERROR');
    expect((await storedProduct(repository)).images ?? []).toHaveLength(0);
  });

  it('mantiene la concurrencia optimista y limpia la subida rechazada', async () => {
    const repository = new ConflictOnReplaceRepository();
    const { app, api } = build({ repository });
    const agent = await loginAdmin(app);

    const created = await uploadImage(agent, 'lap-001', uniquePng(1));
    const image = created.body.image as {
      imageId: string;
      storageKey: string;
    };

    repository.failNextUpdate = true;

    const replaced = await agent
      .put(`/api/admin/products/lap-001/images/${image.imageId}`)
      .attach('image', uniquePng(2), {
        filename: 'replacement.png',
        contentType: 'image/png'
      });

    expect(replaced.status).toBe(409);
    expect(replaced.body.code).toBe('CONFLICT');

    const uploadedKeys = api.uploads.map((entry) => {
      const folder = entry.options.folder;
      return `${String(folder)}/${String(entry.options.public_id)}`;
    });
    const rejectedKey = uploadedKeys[uploadedKeys.length - 1]!;

    expect(api.destroyed.map((entry) => entry.publicId)).toContain(rejectedKey);
    expect((await storedProduct(repository)).images?.[0]?.storageKey).toBe(
      image.storageKey
    );
  });
});
