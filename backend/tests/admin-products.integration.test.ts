import 'dotenv/config';
import {
  CreateTableCommand,
  DeleteTableCommand,
  DescribeTableCommand,
  waitUntilTableExists,
  waitUntilTableNotExists
} from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand
} from '@aws-sdk/lib-dynamodb';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { demoProducts } from '../src/data/products.js';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import {
  DynamoProductRepository,
  ProductAlreadyExistsError,
  ProductVersionConflictError,
  toStoredProduct
} from '../src/repositories/product.repository.js';
import type { Product, ProductImage } from '../src/schemas/product.js';
import type { User } from '../src/schemas/user.js';
import { AdminProductService } from '../src/services/admin-product.service.js';

const TABLE = 'TechStoreProductsAdmin02Test';
const PRODUCT_ID = 'lap-902';
const ACTOR = 'usr-11111111-1111-1111-1111-111111111111';
const NOW = '2026-12-08T00:00:00.000Z';

function assertIsolatedTarget(): void {
  if (TABLE === process.env.PRODUCTS_TABLE) {
    throw new Error('ADMIN-02 ABORTADO: la tabla de prueba es la comercial.');
  }

  if (!/(Restore|Test)$/.test(TABLE)) {
    throw new Error(`ADMIN-02 ABORTADO: la tabla '${TABLE}' no es de pruebas.`);
  }

  const endpoint = process.env.AWS_ENDPOINT_URL ?? '';
  const host = (() => {
    try {
      return new URL(endpoint).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();

  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(
      'ADMIN-02 ABORTADO: la integración solo puede ejecutarse contra ' +
        `DynamoDB Local. AWS_ENDPOINT_URL='${endpoint || '(vacío)'}'.`
    );
  }
}

const endpoint = process.env.AWS_ENDPOINT_URL ?? '';
const pointsToLocalDynamo =
  /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/.test(endpoint);
const integration = pointsToLocalDynamo ? describe : describe.skip;

if (pointsToLocalDynamo) {
  assertIsolatedTarget();
}

const client = createDynamoDbClient();
const doc = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true }
});

function makeImage(): ProductImage {
  return {
    imageId: 'img-22222222-2222-2222-2222-222222222222',
    publicId: `${PRODUCT_ID}/img-22222222-2222-2222-2222-222222222222`,
    secureUrl: `/media/products/${PRODUCT_ID}/img-22222222-2222-2222-2222-222222222222.png`,
    format: 'png',
    width: 1,
    height: 1,
    isPrimary: true,
    position: 0,
    storageKey: `products/${PRODUCT_ID}/img-22222222-2222-2222-2222-222222222222.png`,
    mimeType: 'image/png',
    sizeBytes: 68,
    sha256: 'b'.repeat(64)
  };
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    ...structuredClone(demoProducts[0]!),
    id: PRODUCT_ID,
    images: [makeImage()],
    version: 0,
    isDeleted: false,
    createdAt: NOW,
    updatedAt: NOW,
    createdBy: ACTOR,
    updatedBy: ACTOR,
    ...overrides
  };
}

async function ensureTable(): Promise<void> {
  try {
    await client.send(new DescribeTableCommand({ TableName: TABLE }));
    return;
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'ResourceNotFoundException') {
      throw error;
    }
  }

  await client.send(
    new CreateTableCommand({
      TableName: TABLE,
      AttributeDefinitions: [
        { AttributeName: 'id', AttributeType: 'S' },
        { AttributeName: 'category', AttributeType: 'S' },
        { AttributeName: 'price', AttributeType: 'N' }
      ],
      KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: [
        {
          IndexName: 'category-price-index',
          KeySchema: [
            { AttributeName: 'category', KeyType: 'HASH' },
            { AttributeName: 'price', KeyType: 'RANGE' }
          ],
          Projection: { ProjectionType: 'ALL' }
        }
      ],
      BillingMode: 'PAY_PER_REQUEST'
    })
  );
  await waitUntilTableExists(
    { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
    { TableName: TABLE }
  );
}

async function clearTable(): Promise<void> {
  let lastKey: Record<string, unknown> | undefined;

  do {
    const page = await doc.send(
      new ScanCommand({
        TableName: TABLE,
        ProjectionExpression: '#id',
        ExpressionAttributeNames: { '#id': 'id' },
        ...(lastKey ? { ExclusiveStartKey: lastKey } : {})
      })
    );

    for (const item of page.Items ?? []) {
      await doc.send(
        new DeleteCommand({ TableName: TABLE, Key: { id: String(item.id) } })
      );
    }

    lastKey = page.LastEvaluatedKey;
  } while (lastKey);
}

integration('ADMIN-02 — repositorio real contra DynamoDB Local aislado', () => {
  beforeAll(async () => {
    await ensureTable();
  });

  beforeEach(async () => {
    await clearTable();
  });

  afterAll(async () => {
    try {
      await client.send(new DeleteTableCommand({ TableName: TABLE }));
      await waitUntilTableNotExists(
        { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
        { TableName: TABLE }
      );
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.name !== 'ResourceNotFoundException'
      ) {
        throw error;
      }
    }
  });

  it('crea, impide duplicados y conserva la proyección comercial', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const created = await repository.create(makeProduct());

    expect(created.version).toBe(0);
    await expect(repository.create(makeProduct())).rejects.toBeInstanceOf(
      ProductAlreadyExistsError
    );

    const commercial = await repository.getById(PRODUCT_ID);
    expect(commercial?.id).toBe(PRODUCT_ID);
    expect(commercial).not.toHaveProperty('searchText');
  });

  it('actualiza con versión optimista y detecta escrituras obsoletas', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    await repository.create(makeProduct());

    const updated = await repository.update(
      PRODUCT_ID,
      { price: 1999, stock: 2, imageUrl: null },
      { expectedVersion: 0, updatedAt: NOW, updatedBy: ACTOR }
    );

    expect(updated).toMatchObject({
      price: 1999,
      stock: 2,
      version: 1,
      updatedBy: ACTOR
    });
    expect(updated).not.toHaveProperty('imageUrl');

    await expect(
      repository.update(
        PRODUCT_ID,
        { price: 1 },
        { expectedVersion: 0, updatedAt: NOW, updatedBy: ACTOR }
      )
    ).rejects.toBeInstanceOf(ProductVersionConflictError);
  });

  it('da de baja lógicamente sin borrar el registro ni la galería', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    await repository.create(makeProduct());

    const deleted = await repository.softDelete(PRODUCT_ID, {
      expectedVersion: 0,
      updatedAt: NOW,
      updatedBy: ACTOR,
      deletedAt: NOW,
      deletedBy: ACTOR
    });

    expect(deleted).toMatchObject({
      isDeleted: true,
      version: 1,
      deletedBy: ACTOR
    });
    expect(deleted.images).toHaveLength(1);

    expect(await repository.getById(PRODUCT_ID)).toBeNull();

    const admin = await repository.getById(PRODUCT_ID, { scope: 'admin' });
    expect(admin?.isDeleted).toBe(true);
    expect(admin?.images).toHaveLength(1);

    const hidden = await repository.list(
      { limit: 10 },
      { scope: 'admin', includeDeleted: false }
    );
    expect(hidden.items).toHaveLength(0);

    const visible = await repository.list(
      { limit: 10 },
      { scope: 'admin', includeDeleted: true }
    );
    expect(visible.items.map((item) => item.id)).toEqual([PRODUCT_ID]);

    const hiddenByCategory = await repository.list(
      { category: 'laptop', limit: 10 },
      { scope: 'admin', includeDeleted: false }
    );
    expect(hiddenByCategory.items).toHaveLength(0);

    const visibleByCategory = await repository.list(
      { category: 'laptop', limit: 10 },
      { scope: 'admin', includeDeleted: true }
    );
    expect(visibleByCategory.items.map((item) => item.id)).toEqual([PRODUCT_ID]);

    const stored = await doc.send(
      new ScanCommand({ TableName: TABLE })
    );
    expect(stored.Items).toHaveLength(1);

    await expect(
      repository.softDelete(PRODUCT_ID, {
        expectedVersion: 1,
        updatedAt: NOW,
        updatedBy: ACTOR,
        deletedAt: NOW,
        deletedBy: ACTOR
      })
    ).rejects.toBeInstanceOf(ProductVersionConflictError);
  });

  it('materializa la versión de un producto heredado en su primera edición', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const legacy = toStoredProduct(makeProduct());
    delete legacy.version;
    delete legacy.isDeleted;

    await doc.send(
      new PutCommand({ TableName: TABLE, Item: legacy })
    );

    const updated = await repository.update(
      PRODUCT_ID,
      { stock: 9 },
      { expectedVersion: 0, updatedAt: NOW, updatedBy: ACTOR }
    );

    expect(updated.version).toBe(1);
    expect(updated.stock).toBe(9);
  });

  it('rechaza expectedVersion 1 y 999 en un producto heredado sin version', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const legacy = toStoredProduct(makeProduct());
    delete legacy.version;
    delete legacy.isDeleted;

    await doc.send(new PutCommand({ TableName: TABLE, Item: legacy }));

    for (const expectedVersion of [1, 999]) {
      await expect(
        repository.update(
          PRODUCT_ID,
          { stock: 4 },
          { expectedVersion, updatedAt: NOW, updatedBy: ACTOR }
        )
      ).rejects.toBeInstanceOf(ProductVersionConflictError);
    }

    const updated = await repository.update(
      PRODUCT_ID,
      { stock: 4 },
      { expectedVersion: 0, updatedAt: NOW, updatedBy: ACTOR }
    );
    expect(updated).toMatchObject({ stock: 4, version: 1 });
  });

  it('rechaza expectedVersion 1 y 999 en la baja lógica de un producto heredado', async () => {
    const repository = new DynamoProductRepository(client, TABLE);

    const legacyDelete = toStoredProduct(makeProduct());
    delete legacyDelete.version;
    delete legacyDelete.isDeleted;

    await doc.send(new PutCommand({ TableName: TABLE, Item: legacyDelete }));

    for (const expectedVersion of [1, 999]) {
      await expect(
        repository.softDelete(PRODUCT_ID, {
          expectedVersion,
          updatedAt: NOW,
          updatedBy: ACTOR,
          deletedAt: NOW,
          deletedBy: ACTOR
        })
      ).rejects.toBeInstanceOf(ProductVersionConflictError);
    }

    const deleted = await repository.softDelete(PRODUCT_ID, {
      expectedVersion: 0,
      updatedAt: NOW,
      updatedBy: ACTOR,
      deletedAt: NOW,
      deletedBy: ACTOR
    });
    expect(deleted).toMatchObject({ isDeleted: true, version: 1 });
  });

  it('actualiza searchText en la misma escritura y lo refleja en las búsquedas', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const service = new AdminProductService(repository);
    const actor: User = {
      userId: ACTOR,
      email: 'admin@techstore.test',
      displayName: 'Admin',
      passwordHash: 'not-used',
      role: 'ADMIN',
      status: 'ACTIVE',
      createdAt: NOW,
      updatedAt: NOW,
      createdBy: ACTOR,
      updatedBy: ACTOR,
      version: 0,
      entity: 'user'
    };

    await repository.create(
      makeProduct({
        name: 'Portátil Índice Inicial',
        brand: 'MarcaInicial',
        keywords: ['alfaunico', 'betainicial', 'gammaunico']
      })
    );

    const initial = await repository.list(
      { q: 'alfaunico', limit: 10 },
      { scope: 'admin', includeDeleted: true }
    );
    expect(initial.items.map((item) => item.id)).toEqual([PRODUCT_ID]);

    await service.update(
      PRODUCT_ID,
      {
        expectedVersion: 0,
        name: 'Portátil Índice Nuevo',
        brand: 'MarcaNueva',
        keywords: ['deltanueva', 'epsilonnueva', 'zetanueva']
      },
      actor
    );

    const byName = await repository.list({ q: 'índice nuevo', limit: 10 });
    expect(byName.items.map((item) => item.id)).toEqual([PRODUCT_ID]);

    const byBrand = await repository.list({ q: 'marcanueva', limit: 10 });
    expect(byBrand.items.map((item) => item.id)).toEqual([PRODUCT_ID]);

    const byKeyword = await repository.list({ q: 'deltanueva', limit: 10 });
    expect(byKeyword.items.map((item) => item.id)).toEqual([PRODUCT_ID]);

    const previousKeyword = await repository.list({
      q: 'alfaunico',
      limit: 10
    });
    expect(previousKeyword.items).toHaveLength(0);

    const stored = await doc.send(
      new ScanCommand({ TableName: TABLE })
    );
    expect(stored.Items?.[0]?.searchText).toBe(
      'portátil índice nuevo marcanueva laptop deltanueva epsilonnueva zetanueva'
    );
  });
});
