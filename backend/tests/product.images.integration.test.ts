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
import { env } from '../src/config/env.js';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import {
  DynamoProductRepository,
  toStoredProduct
} from '../src/repositories/product.repository.js';
import type { ProductImage } from '../src/schemas/product.js';

const TABLE = 'TechStoreProductsF23R1Test';
const PRODUCT_ID = 'lap-999';
const OPTIONS = {
  expectedVersion: 0,
  updatedAt: '2026-12-06T00:00:00.000Z',
  updatedBy: 'usr-11111111-1111-1111-1111-111111111111'
};

/**
 * Guard obligatorio: estas pruebas crean y vacían una tabla. Solo pueden
 * ejecutarse contra DynamoDB Local o un entorno de pruebas autorizado, y
 * nunca contra la tabla comercial.
 */
function assertIsolatedProductsTarget(): void {
  if (TABLE === env.PRODUCTS_TABLE) {
    throw new Error(
      'F2.3-R1 ABORTADO: la tabla de prueba es la tabla comercial.'
    );
  }

  if (!/(Restore|Test)$/.test(TABLE)) {
    throw new Error(
      `F2.3-R1 ABORTADO: la tabla '${TABLE}' no es de pruebas.`
    );
  }

  const endpoint = process.env.AWS_ENDPOINT_URL ?? '';
  let host = '';

  try {
    host = new URL(endpoint).hostname.toLowerCase();
  } catch {
    host = '';
  }

  const isLoopback =
    host === '127.0.0.1' || host === 'localhost' || host === '::1';

  if (!isLoopback) {
    throw new Error(
      'F2.3-R1 ABORTADO: la integración solo puede ejecutarse contra ' +
        `DynamoDB Local. AWS_ENDPOINT_URL='${endpoint || '(vacío)'}'.`
    );
  }
}

const endpoint = process.env.AWS_ENDPOINT_URL ?? '';
const pointsToLocalDynamo =
  /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/.test(endpoint);
const integration = pointsToLocalDynamo ? describe : describe.skip;

if (pointsToLocalDynamo) {
  assertIsolatedProductsTarget();
}

const client = createDynamoDbClient();
const doc = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true }
});

function seedProduct(): Record<string, unknown> {
  const base = structuredClone(demoProducts[0]!);

  return toStoredProduct({
    ...base,
    id: PRODUCT_ID,
    images: [],
    version: 0,
    isDeleted: false
  });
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
      AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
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
        new DeleteCommand({
          TableName: TABLE,
          Key: { id: String(item.id) }
        })
      );
    }

    lastKey = page.LastEvaluatedKey;
  } while (lastKey);
}

async function seed(): Promise<void> {
  await doc.send(
    new PutCommand({
      TableName: TABLE,
      Item: seedProduct()
    })
  );
}

function makeImage(): ProductImage {
  const imageId = 'img-11111111-1111-1111-1111-111111111111';

  return {
    imageId,
    publicId: `${PRODUCT_ID}/${imageId}`,
    secureUrl: `/media/products/${PRODUCT_ID}/${imageId}.png`,
    format: 'png',
    width: 1,
    height: 1,
    bytes: 68,
    storageKey: `products/${PRODUCT_ID}/${imageId}.png`,
    mimeType: 'image/png',
    sizeBytes: 68,
    sha256: 'a'.repeat(64),
    isPrimary: true,
    position: 0
  };
}

function makeCloudinaryImage(): ProductImage {
  const imageId = 'img-22222222-2222-2222-2222-222222222222';
  const publicId = `techstore/products/${PRODUCT_ID}/${imageId}`;

  return {
    imageId,
    publicId,
    secureUrl: `https://res.cloudinary.com/demo/image/upload/v1734567890/${publicId}`,
    format: 'webp',
    width: 800,
    height: 600,
    bytes: 45678,
    resourceVersion: 1734567890,
    storageKey: publicId,
    mimeType: 'image/webp',
    sizeBytes: 45678,
    sha256: 'b'.repeat(64),
    isPrimary: true,
    position: 0
  };
}

integration('F2.3-R1 — integración aislada con TechStoreProductsF23R1Test', () => {
  beforeAll(async () => {
    await ensureTable();
  });

  beforeEach(async () => {
    await clearTable();
    await seed();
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

  it('I2. updateImages real incrementa versión y persiste solo la galería', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const updated = await repository.updateImages(
      PRODUCT_ID,
      [makeImage()],
      OPTIONS
    );

    expect(updated.version).toBe(1);
    expect(updated.images).toEqual([makeImage()]);
    expect(updated.updatedBy).toBe(OPTIONS.updatedBy);
    expect(updated.updatedAt).toBe(OPTIONS.updatedAt);

    const read = await repository.getById(PRODUCT_ID, {
      scope: 'admin',
      consistentRead: true
    });

    expect(read?.version).toBe(1);
    expect(read?.images).toEqual([makeImage()]);
  });

  it('I3. una versión obsoleta produce conflicto definitivo con attempts=1', async () => {
    const repository = new DynamoProductRepository(client, TABLE);

    await repository.updateImages(PRODUCT_ID, [makeImage()], OPTIONS);

    await expect(
      repository.updateImages(PRODUCT_ID, [], OPTIONS)
    ).rejects.toMatchObject({
      name: 'ProductVersionConflictError',
      definitelyNotCommitted: true
    });
  });

  it('I4. getById admite lectura fuerte y scope admin', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const product = await repository.getById(PRODUCT_ID, {
      scope: 'admin',
      consistentRead: true
    });

    expect(product?.id).toBe(PRODUCT_ID);
    expect(product?.images).toEqual([]);
  });

  it('I6. persiste íntegramente una imagen de Cloudinary (URL, public_id y versión)', async () => {
    const repository = new DynamoProductRepository(client, TABLE);
    const image = makeCloudinaryImage();

    const updated = await repository.updateImages(PRODUCT_ID, [image], OPTIONS);

    expect(updated.version).toBe(1);
    expect(updated.images).toEqual([image]);

    const read = await repository.getById(PRODUCT_ID, {
      scope: 'admin',
      consistentRead: true
    });

    expect(read?.images).toEqual([image]);
    expect(read?.images?.[0]?.secureUrl).toMatch(
      /^https:\/\/res\.cloudinary\.com\//
    );
    expect(read?.images?.[0]?.storageKey).toBe(
      `techstore/products/${PRODUCT_ID}/${image.imageId}`
    );
    expect(read?.images?.[0]?.resourceVersion).toBe(1734567890);
  });
});
