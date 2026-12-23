import { afterEach, describe, expect, it, vi } from 'vitest';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { demoProducts } from '../src/data/products.js';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import {
  DynamoProductRepository,
  StrongConsistencyUnsupportedError
} from '../src/repositories/product.repository.js';
import {
  productSchema,
  toProductView,
  type Product
} from '../src/schemas/product.js';
import { FakeRepository } from './helpers.js';

const TABLE = 'TechStoreProducts';

interface CapturedInput {
  FilterExpression?: string;
  UpdateExpression?: string;
  ConditionExpression?: string;
  ExpressionAttributeValues?: Record<string, unknown>;
  ExpressionAttributeNames?: Record<string, string>;
  ConsistentRead?: boolean;
  IndexName?: string;
}

function captureDynamoSend(
  responder: (call: number) => unknown = () => ({ Items: [], $metadata: {} })
): { inputs: CapturedInput[]; calls: () => number } {
  const inputs: CapturedInput[] = [];
  let count = 0;

  vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockImplementation(
    async (command: { input: CapturedInput }) => {
      count += 1;
      inputs.push(command.input);
      return responder(count) as never;
    }
  );

  return { inputs, calls: () => count };
}

afterEach(() => {
  vi.restoreAllMocks();
});

const baseProduct = demoProducts[0]!;

const productWithAdminMetadata: Product = {
  ...baseProduct,
  images: [
    {
      imageId: 'img-001',
      publicId: 'techstore/lap-001/main',
      secureUrl:
        'https://res.cloudinary.com/demo/image/upload/v1/techstore/lap-001/main.jpg',
      format: 'jpg',
      width: 1200,
      height: 800,
      bytes: 123456,
      isPrimary: true,
      position: 0
    }
  ],
  isDeleted: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  createdBy: 'admin-001',
  updatedBy: 'admin-001',
  version: 3
};

describe('F2 — esquema de producto del núcleo de datos', () => {
  it('acepta los campos administrativos y la galería sin romper el producto base', () => {
    expect(() => productSchema.parse(productWithAdminMetadata)).not.toThrow();
    expect(() => productSchema.parse(baseProduct)).not.toThrow();
  });

  it('rechaza una galería con más de 8 imágenes', () => {
    const image = productWithAdminMetadata.images![0]!;
    const invalid = {
      ...productWithAdminMetadata,
      images: Array.from({ length: 9 }, (_, index) => ({
        ...image,
        imageId: `img-${index}`,
        position: index
      }))
    };

    expect(() => productSchema.parse(invalid)).toThrow();
  });

  it('toProductView no filtra campos administrativos al catálogo comercial', () => {
    const view = toProductView(productWithAdminMetadata);

    for (const adminField of [
      'isDeleted',
      'deletedAt',
      'deletedBy',
      'createdAt',
      'updatedAt',
      'createdBy',
      'updatedBy',
      'version'
    ]) {
      expect(adminField in view).toBe(false);
    }

    expect(view.images?.[0]?.isPrimary).toBe(true);
    expect(view.inStock).toBe(baseProduct.stock > 0);
  });

  it('toProductView prefiere la galería sobre la imagen heredada imageUrl', () => {
    const withBoth = {
      ...productWithAdminMetadata,
      imageUrl: 'https://example.com/legacy.jpg'
    };
    const view = toProductView(withBoth);

    expect(view.images).toHaveLength(1);
    expect('imageUrl' in view).toBe(false);
  });

  it('toProductView conserva imageUrl heredado cuando no hay galería', () => {
    const legacy: Product = {
      ...baseProduct,
      imageUrl: 'https://example.com/legacy.jpg'
    };
    const view = toProductView(legacy);

    expect(view.imageUrl).toBe('https://example.com/legacy.jpg');
    expect('images' in view).toBe(false);
  });
});

describe('F2 — soft delete en el repositorio de productos', () => {
  const deleted: Product = {
    ...baseProduct,
    isDeleted: true,
    deletedAt: '2026-02-01T00:00:00.000Z',
    deletedBy: 'admin-001'
  };

  it('el scope comercial oculta el producto eliminado y el scope admin lo conserva', async () => {
    const repository = new FakeRepository([deleted]);

    expect(await repository.getById(deleted.id)).toBeNull();
    expect(await repository.getById(deleted.id, { scope: 'admin' })).not.toBeNull();

    expect((await repository.list({ limit: 10 })).items).toHaveLength(0);
    expect(
      (await repository.list({ limit: 10 }, { scope: 'admin' })).items
    ).toHaveLength(1);
  });

  it('el scope comercial agrega el filtro de soft delete y el admin no', async () => {
    const capture = captureDynamoSend();
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.list({ limit: 5 });

    expect(capture.inputs[0]?.FilterExpression).toBe(
      '(attribute_not_exists(#isDeleted) OR #isDeleted = :false)'
    );
    expect(capture.inputs[0]?.ExpressionAttributeValues?.[':false']).toBe(false);

    capture.inputs.length = 0;
    await repository.list({ limit: 5 }, { scope: 'admin' });

    expect(capture.inputs[0]?.FilterExpression).toBeUndefined();
  });

  it('getById aplica el soft delete solo en el scope comercial', async () => {
    const stored = { ...deleted, searchText: 'techbook' };
    captureDynamoSend(() => ({ Item: stored, $metadata: {} }));
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    expect(await repository.getById(deleted.id)).toBeNull();
    expect(await repository.getById(deleted.id, { scope: 'admin' })).not.toBeNull();
  });
});

describe('F2 — robustez de BatchGetItem', () => {
  it('reintenta las UnprocessedKeys hasta obtener el producto', async () => {
    const stored = { ...baseProduct, searchText: 'techbook' };
    const capture = captureDynamoSend((call) =>
      call === 1
        ? {
            Responses: { [TABLE]: [] },
            UnprocessedKeys: { [TABLE]: { Keys: [{ id: baseProduct.id }] } },
            $metadata: {}
          }
        : {
            Responses: { [TABLE]: [stored] },
            $metadata: {}
          }
    );
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const items = await repository.getByIds([baseProduct.id]);

    expect(items.map((item) => item.id)).toEqual([baseProduct.id]);
    expect(capture.calls()).toBe(2);
  });
});

describe('F2.1 — consistencia de lectura en list()', () => {
  it('envía ConsistentRead: true en Scan cuando se solicita', async () => {
    const capture = captureDynamoSend();
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.list({ limit: 5 }, { consistentRead: true });

    expect(capture.inputs[0]?.ConsistentRead).toBe(true);
  });

  it('no envía ConsistentRead en Scan cuando no se solicita', async () => {
    const capture = captureDynamoSend();
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.list({ limit: 5 });

    expect('ConsistentRead' in (capture.inputs[0] ?? {})).toBe(false);
  });

  it('rechaza la lectura fuerte sobre category-price-index', async () => {
    const capture = captureDynamoSend();
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await expect(
      repository.list({ category: 'laptop', limit: 5 }, { consistentRead: true })
    ).rejects.toBeInstanceOf(StrongConsistencyUnsupportedError);

    expect(capture.calls()).toBe(0);
  });

  it('no envía ConsistentRead en Query sobre el GSI', async () => {
    const capture = captureDynamoSend();
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.list({ category: 'laptop', limit: 5 });

    expect(capture.inputs[0]?.IndexName).toBe('category-price-index');
    expect('ConsistentRead' in (capture.inputs[0] ?? {})).toBe(false);
  });
});

describe('F2.1 — política de reintentos de BatchGetItem', () => {
  const stored = { ...baseProduct, searchText: 'techbook' };

  it('se recupera tras tres reintentos adicionales', async () => {
    const capture = captureDynamoSend((call) =>
      call <= 3
        ? {
            Responses: { [TABLE]: [] },
            UnprocessedKeys: { [TABLE]: { Keys: [{ id: baseProduct.id }] } },
            $metadata: {}
          }
        : { Responses: { [TABLE]: [stored] }, $metadata: {} }
    );
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const items = await repository.getByIds([baseProduct.id]);

    expect(items.map((item) => item.id)).toEqual([baseProduct.id]);
    expect(capture.calls()).toBe(4);
  });

  it('se recupera en el quinto reintento adicional (sexta llamada)', async () => {
    const capture = captureDynamoSend((call) =>
      call <= 5
        ? {
            Responses: { [TABLE]: [] },
            UnprocessedKeys: { [TABLE]: { Keys: [{ id: baseProduct.id }] } },
            $metadata: {}
          }
        : { Responses: { [TABLE]: [stored] }, $metadata: {} }
    );
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const items = await repository.getByIds([baseProduct.id]);

    expect(items.map((item) => item.id)).toEqual([baseProduct.id]);
    expect(capture.calls()).toBe(6);
  });

  it('lanza error tras agotar los cinco reintentos adicionales', async () => {
    const capture = captureDynamoSend(() => ({
      Responses: { [TABLE]: [] },
      UnprocessedKeys: { [TABLE]: { Keys: [{ id: baseProduct.id }] } },
      $metadata: {}
    }));
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await expect(repository.getByIds([baseProduct.id])).rejects.toThrow(
      'BatchGetItem devolvió UnprocessedKeys tras 6 intentos (1 inicial + 5 reintentos).'
    );
    expect(capture.calls()).toBe(6);
  });

  it('propaga el error del SDK sin reintentarlo', async () => {
    const sdkError = new Error('ProvisionedThroughputExceededException');
    sdkError.name = 'ProvisionedThroughputExceededException';
    const send = vi
      .spyOn(DynamoDBDocumentClient.prototype, 'send')
      .mockRejectedValue(sdkError);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await expect(repository.getByIds([baseProduct.id])).rejects.toBe(sdkError);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('F2.1 — soft delete en Query y getByIds', () => {
  it('el scope comercial filtra eliminados en Query con categoría', async () => {
    const capture = captureDynamoSend();
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.list({ category: 'laptop', limit: 5 });

    expect(capture.inputs[0]?.IndexName).toBe('category-price-index');
    expect(capture.inputs[0]?.FilterExpression).toContain(
      'attribute_not_exists(#isDeleted)'
    );
  });

  it('getByIds oculta eliminados en comercial y los conserva en admin', async () => {
    const deleted = { ...demoProducts[1]!, isDeleted: true };
    const visible = demoProducts[2]!;
    captureDynamoSend(() => ({
      Responses: { [TABLE]: [deleted, visible] },
      $metadata: {}
    }));
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const commercial = await repository.getByIds([deleted.id, visible.id]);
    const admin = await repository.getByIds([deleted.id, visible.id], {
      scope: 'admin'
    });

    expect(commercial.map((product) => product.id)).toEqual([visible.id]);
    expect(admin.map((product) => product.id).sort()).toEqual(
      [deleted.id, visible.id].sort()
    );
  });
});

describe('ADMIN-FIX-01 — specs editables sin tocar la galería', () => {
  it('escribe specs en la misma actualización atómica y no incluye images', async () => {
    const specs: Product['specs'] = {
      cpu: 'Ryzen 7 7840U',
      ramGb: 32,
      storageGb: 512,
      storageType: 'SSD',
      screenInches: 14,
      resolution: '1920x1200',
      gpu: 'Radeon 780M',
      os: 'macOS',
      weightKg: 1.3
    };
    const stored = { ...baseProduct, version: 4, searchText: 'techbook' };
    const capture = captureDynamoSend(() => ({
      Attributes: stored,
      $metadata: {}
    }));
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.update(
      baseProduct.id,
      { specs },
      {
        expectedVersion: 3,
        updatedAt: '2026-01-03T00:00:00.000Z',
        updatedBy: 'admin-001'
      }
    );

    const input = capture.inputs[0];

    expect(input?.UpdateExpression).toContain('#specs = :specs');
    expect(input?.UpdateExpression).not.toContain('#images');
    expect(input?.ConditionExpression).toContain('#version');
    expect(input?.ExpressionAttributeValues).toMatchObject({ ':specs': specs });
  });

  it('persiste la garantía en la misma actualización atómica', async () => {
    const stored = {
      ...baseProduct,
      warranty: { duration: 12, unit: 'months' },
      version: 4,
      searchText: 'techbook'
    };
    const capture = captureDynamoSend(() => ({
      Attributes: stored,
      $metadata: {}
    }));
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.update(
      baseProduct.id,
      { warranty: { duration: 12, unit: 'months' } },
      {
        expectedVersion: 3,
        updatedAt: '2026-01-03T00:00:00.000Z',
        updatedBy: 'admin-001'
      }
    );

    const input = capture.inputs[0];

    expect(input?.UpdateExpression).toContain('#warranty = :warranty');
    expect(input?.ExpressionAttributeValues).toMatchObject({
      ':warranty': { duration: 12, unit: 'months' }
    });
  });

  it('elimina la garantía con REMOVE cuando se envía null', async () => {
    const stored = { ...baseProduct, version: 4, searchText: 'techbook' };
    const capture = captureDynamoSend(() => ({
      Attributes: stored,
      $metadata: {}
    }));
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.update(
      baseProduct.id,
      { warranty: null },
      {
        expectedVersion: 3,
        updatedAt: '2026-01-03T00:00:00.000Z',
        updatedBy: 'admin-001'
      }
    );

    const input = capture.inputs[0];

    expect(input?.UpdateExpression).toContain('REMOVE #warranty');
    expect(input?.ExpressionAttributeNames).toMatchObject({
      '#warranty': 'warranty'
    });
  });
});
