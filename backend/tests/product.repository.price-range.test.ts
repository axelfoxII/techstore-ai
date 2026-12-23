import 'dotenv/config';
import { DescribeTableCommand } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import { DynamoProductRepository } from '../src/repositories/product.repository.js';
import type { ProductFilters } from '../src/schemas/product.js';
import { ScriptedLlm, toolCall } from './helpers.js';

interface CapturedInput {
  KeyConditionExpression?: string;
  FilterExpression?: string;
  IndexName?: string;
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: Record<string, unknown>;
}

/**
 * Captura el input real del comando DynamoDB sin hacer ninguna petición de red.
 * El repositorio construye su propio DynamoDBDocumentClient, por eso se
 * intercepta el método `send` de la clase.
 */
function captureDynamoInputs(): {
  inputs: CapturedInput[];
  restore: () => void;
} {
  const inputs: CapturedInput[] = [];
  const spy = vi
    .spyOn(DynamoDBDocumentClient.prototype, 'send')
    .mockImplementation(async (command: { input: CapturedInput }) => {
      inputs.push(command.input);
      return { Items: [], $metadata: {} } as never;
    });

  return {
    inputs,
    restore: () => spy.mockRestore()
  };
}

async function listCapturing(
  filters: ProductFilters
): Promise<CapturedInput[]> {
  const capture = captureDynamoInputs();

  try {
    const repository = new DynamoProductRepository(createDynamoDbClient());
    await repository.list(filters);
    return capture.inputs;
  } finally {
    capture.restore();
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DynamoProductRepository — KeyConditionExpression del GSI', () => {
  it('usa una sola condición BETWEEN cuando hay precio mínimo y máximo', async () => {
    const inputs = await listCapturing({
      category: 'laptop',
      minPrice: 500,
      maxPrice: 1000,
      inStockOnly: true,
      limit: 5
    });

    expect(inputs).toHaveLength(1);
    expect(inputs[0]?.IndexName).toBe('category-price-index');
    expect(inputs[0]?.KeyConditionExpression).toBe(
      '#category = :category AND #price BETWEEN :minPrice AND :maxPrice'
    );
    expect(inputs[0]?.ExpressionAttributeValues).toMatchObject({
      ':category': 'laptop',
      ':minPrice': 500,
      ':maxPrice': 1000,
      ':zero': 0
    });
  });

  it('conserva >= cuando solo hay precio mínimo', async () => {
    const inputs = await listCapturing({
      category: 'laptop',
      minPrice: 500,
      limit: 5
    });

    expect(inputs[0]?.KeyConditionExpression).toBe(
      '#category = :category AND #price >= :minPrice'
    );
    expect(inputs[0]?.ExpressionAttributeValues).toMatchObject({
      ':category': 'laptop',
      ':minPrice': 500
    });
  });

  it('conserva <= cuando solo hay precio máximo', async () => {
    const inputs = await listCapturing({
      category: 'laptop',
      maxPrice: 1000,
      limit: 5
    });

    expect(inputs[0]?.KeyConditionExpression).toBe(
      '#category = :category AND #price <= :maxPrice'
    );
    expect(inputs[0]?.ExpressionAttributeValues).toMatchObject({
      ':category': 'laptop',
      ':maxPrice': 1000
    });
  });

  it('usa BETWEEN cuando precio mínimo y máximo son iguales', async () => {
    const inputs = await listCapturing({
      category: 'laptop',
      minPrice: 899,
      maxPrice: 899,
      limit: 5
    });

    expect(inputs[0]?.KeyConditionExpression).toBe(
      '#category = :category AND #price BETWEEN :minPrice AND :maxPrice'
    );
    expect(inputs[0]?.ExpressionAttributeValues).toMatchObject({
      ':minPrice': 899,
      ':maxPrice': 899
    });
  });

  it('sin categoría usa Scan y mantiene ambos límites en FilterExpression', async () => {
    const inputs = await listCapturing({
      minPrice: 500,
      maxPrice: 1000,
      limit: 5
    });

    expect(inputs).toHaveLength(1);
    expect(inputs[0]?.KeyConditionExpression).toBeUndefined();
    expect(inputs[0]?.FilterExpression).toBe(
      '(attribute_not_exists(#isDeleted) OR #isDeleted = :false) ' +
        'AND #price >= :minPrice AND #price <= :maxPrice'
    );
    expect(inputs[0]?.ExpressionAttributeValues).toMatchObject({
      ':minPrice': 500,
      ':maxPrice': 1000,
      ':false': false
    });
  });
});

const localEndpoint = env.AWS_ENDPOINT_URL ?? '';
const pointsToLocalDynamo =
  /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(localEndpoint);

async function isDynamoReady(): Promise<boolean> {
  if (!pointsToLocalDynamo) {
    return false;
  }

  try {
    const result = await createDynamoDbClient().send(
      new DescribeTableCommand({ TableName: env.PRODUCTS_TABLE })
    );
    const index = result.Table?.GlobalSecondaryIndexes?.find(
      (candidate) => candidate.IndexName === 'category-price-index'
    );

    return (
      result.Table?.TableStatus === 'ACTIVE' && index?.IndexStatus === 'ACTIVE'
    );
  } catch {
    return false;
  }
}

const dynamoReady = await isDynamoReady();
const integration = dynamoReady ? describe : describe.skip;

const EXPECTED_LAPTOPS_500_1000 = [
  'lap-001',
  'lap-002',
  'lap-004',
  'lap-005',
  'lap-006'
];

integration('T26-R1 — integración real con DynamoDB Local', () => {
  function buildRealApp(script: ConstructorParameters<typeof ScriptedLlm>[0] = []) {
    const repository = new DynamoProductRepository(createDynamoDbClient());

    return {
      app: createApp({
        productRepository: repository,
        llmClient: new ScriptedLlm(script),
        healthCheck: async () => ({
          status: 'ready',
          checks: {
            dynamodb: { status: 'up', table: env.PRODUCTS_TABLE }
          }
        })
      }),
      repository
    };
  }

  it('repositorio: categoría + precio mínimo + máximo respeta el rango', async () => {
    const { repository } = buildRealApp();
    const page = await repository.list({
      category: 'laptop',
      minPrice: 500,
      maxPrice: 1000,
      inStockOnly: true,
      limit: 20
    });

    expect(page.items.map((item) => item.id).sort()).toEqual(
      EXPECTED_LAPTOPS_500_1000
    );
    expect(
      page.items.every(
        (item) => item.price >= 500 && item.price <= 1000 && item.stock > 0
      )
    ).toBe(true);
  });

  it('repositorio: precio mínimo igual al máximo devuelve solo ese producto', async () => {
    const { repository } = buildRealApp();
    const page = await repository.list({
      category: 'laptop',
      minPrice: 899,
      maxPrice: 899,
      inStockOnly: true,
      limit: 20
    });

    expect(page.items.map((item) => item.id)).toEqual(['lap-002']);
  });

  it('HTTP real: GET /api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true', async () => {
    const { app } = buildRealApp();
    const response = await request(app).get(
      '/api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true'
    );

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(EXPECTED_LAPTOPS_500_1000.length);
    expect(
      response.body.items.map((item: { id: string }) => item.id).sort()
    ).toEqual(EXPECTED_LAPTOPS_500_1000);
    expect(
      response.body.items.every(
        (item: { price: number; inStock: boolean }) =>
          item.price >= 500 && item.price <= 1000 && item.inStock
      )
    ).toBe(true);
  });

  it('HTTP real: sin categoría mantiene ambos límites en el Scan', async () => {
    const { app } = buildRealApp();
    const response = await request(app).get(
      '/api/products?minPrice=500&maxPrice=1000&inStockOnly=true'
    );

    expect(response.status).toBe(200);
    expect(
      response.body.items.every(
        (item: { price: number; inStock: boolean }) =>
          item.price >= 500 && item.price <= 1000 && item.inStock
      )
    ).toBe(true);
    expect(
      response.body.items.map((item: { id: string }) => item.id).sort()
    ).toEqual(EXPECTED_LAPTOPS_500_1000);
  });

  it('chat real: search_products con ambos límites no lanza ValidationException', async () => {
    const { app } = buildRealApp([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', {
            category: 'laptop',
            minPrice: 500,
            maxPrice: 1000,
            inStockOnly: true
          })
        ]
      },
      {
        content: 'Estos equipos encajan en el rango solicitado.',
        toolCalls: []
      }
    ]);

    const response = await request(app)
      .post('/api/chat')
      .send({ message: 'Busco laptops entre 500 y 1000 dólares' });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(
      response.body.products.map((product: { id: string }) => product.id).sort()
    ).toEqual(EXPECTED_LAPTOPS_500_1000);
    expect(
      response.body.products.every(
        (product: { price: number; inStock: boolean }) =>
          product.price >= 500 && product.price <= 1000 && product.inStock
      )
    ).toBe(true);
  });
});
