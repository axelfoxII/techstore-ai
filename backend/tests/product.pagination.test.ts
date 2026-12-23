import { afterEach, describe, expect, it, vi } from 'vitest';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { demoProducts } from '../src/data/products.js';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import { DynamoProductRepository } from '../src/repositories/product.repository.js';
import type { Product } from '../src/schemas/product.js';

const TABLE = 'TechStoreProducts';

interface MockInput {
  Limit?: number;
  ExclusiveStartKey?: { id?: string };
  FilterExpression?: string;
  IndexName?: string;
  ConsistentRead?: boolean;
}

interface MockCall extends MockInput {
  command: 'scan' | 'query';
}

function startIndex(key?: { id?: string }): number {
  if (!key?.id) {
    return 0;
  }

  const match = /^cursor-(\d+)$/.exec(key.id);
  return match ? Number(match[1]) : 0;
}

/**
 * Doble controlado de DynamoDB que reproduce el comportamiento relevante:
 * `Limit` cuenta elementos evaluados y `FilterExpression` se aplica después.
 * El cursor se codifica como `{ id: 'cursor-<índice>' }`.
 */
function createPagedDynamoMock(items: Product[]): { calls: MockCall[] } {
  const calls: MockCall[] = [];

  vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockImplementation(
    async (command: { input: MockInput }) => {
      const input = command.input;
      const isQuery = input.IndexName === 'category-price-index';
      calls.push({ ...input, command: isQuery ? 'query' : 'scan' });

      const limit = input.Limit ?? 20;
      const from = startIndex(input.ExclusiveStartKey);
      const evaluated = items.slice(from, from + limit);
      const filtersSoftDelete =
        input.FilterExpression?.includes('attribute_not_exists(#isDeleted)') ??
        false;
      const matches = filtersSoftDelete
        ? evaluated.filter((item) => item.isDeleted !== true)
        : evaluated;
      const next = from + evaluated.length;

      return {
        Items: matches,
        ...(next < items.length
          ? { LastEvaluatedKey: { id: `cursor-${next}` } }
          : {}),
        $metadata: {}
      } as never;
    }
  );

  return { calls };
}

function decodeCursor(cursor: string): { id?: string } {
  return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
    id?: string;
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

const laptops = demoProducts.filter((product) => product.category === 'laptop');

const dataset: Product[] = [
  laptops[0]!,
  {
    ...laptops[1]!,
    isDeleted: true,
    deletedAt: '2026-02-01T00:00:00.000Z',
    deletedBy: 'admin-001'
  },
  laptops[2]!,
  laptops[3]!,
  {
    ...laptops[4]!,
    isDeleted: true,
    deletedAt: '2026-02-02T00:00:00.000Z',
    deletedBy: 'admin-001'
  },
  laptops[5]!
];

const visibleIds = dataset
  .filter((product) => product.isDeleted !== true)
  .map((product) => product.id);
const deletedIds = dataset
  .filter((product) => product.isDeleted === true)
  .map((product) => product.id);

describe('F2.1 — paginación mediante Scan', () => {
  it('compensa el límite cuando FilterExpression descarta eliminados', async () => {
    const mock = createPagedDynamoMock(dataset);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const page = await repository.list({ limit: 2 });

    expect(page.items.map((product) => product.id)).toEqual(
      visibleIds.slice(0, 2)
    );
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls[0]?.Limit).toBe(2);
    expect(mock.calls[1]?.Limit).toBe(1);
    expect(page.items.some((product) => deletedIds.includes(product.id))).toBe(
      false
    );
    expect(page.nextCursor).toBeDefined();
    expect(decodeCursor(page.nextCursor!)).toEqual({ id: 'cursor-3' });
  });

  it('continúa por nextCursor sin duplicados ni omisiones', async () => {
    createPagedDynamoMock(dataset);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const first = await repository.list({ limit: 2 });
    const second = await repository.list({
      limit: 2,
      cursor: first.nextCursor!
    });

    const combined = [...first.items, ...second.items].map(
      (product) => product.id
    );

    expect(new Set(combined).size).toBe(combined.length);
    expect([...combined].sort()).toEqual([...visibleIds].sort());
    expect(second.nextCursor).toBeUndefined();
  });

  it('termina sin nextCursor cuando el límite supera los resultados', async () => {
    const mock = createPagedDynamoMock(dataset);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const page = await repository.list({ limit: 10 });

    expect(page.items.map((product) => product.id).sort()).toEqual(
      [...visibleIds].sort()
    );
    expect(page.nextCursor).toBeUndefined();
    expect(mock.calls).toHaveLength(1);
  });

  it('el scope admin incluye los productos eliminados', async () => {
    createPagedDynamoMock(dataset);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const page = await repository.list({ limit: 10 }, { scope: 'admin' });

    expect(page.items.map((product) => product.id).sort()).toEqual(
      dataset.map((product) => product.id).sort()
    );
    expect(page.nextCursor).toBeUndefined();
  });

  it('compensa el límite cuando la primera página contiene IDs excluidos', async () => {
    const pageItems = [laptops[0]!, laptops[2]!, laptops[3]!, laptops[5]!];
    const excludedIds = [pageItems[0].id, pageItems[1].id];
    const mock = createPagedDynamoMock(pageItems);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const page = await repository.list({
      limit: 2,
      excludedProductIds: excludedIds
    });

    expect(page.items.map((product) => product.id)).toEqual(
      pageItems.slice(2).map((product) => product.id)
    );
    expect(page.items.some((product) => excludedIds.includes(product.id))).toBe(
      false
    );
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls.map((call) => call.Limit)).toEqual([2, 2]);
    expect(page.nextCursor).toBeUndefined();
  });

  it('compensa el límite cuando la página contiene marcas excluidas', async () => {
    const pageItems = [laptops[0]!, laptops[2]!, laptops[3]!, laptops[5]!];
    const excludedBrands = [pageItems[0].brand, pageItems[1].brand];
    const mock = createPagedDynamoMock(pageItems);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const page = await repository.list({
      limit: 2,
      excludedBrands
    });

    expect(page.items.every((product) => !excludedBrands.includes(product.brand))).toBe(
      true
    );
    expect(page.items.map((product) => product.id)).toEqual(
      pageItems.slice(2).map((product) => product.id)
    );
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls.map((call) => call.Limit)).toEqual([2, 2]);
    expect(page.nextCursor).toBeUndefined();
  });

  it('filtra por garantía, duración normalizada y ausencia del atributo', async () => {
    const pageItems = [
      { ...laptops[0]!, warranty: { duration: 12, unit: 'months' as const } },
      { ...laptops[1]!, warranty: { duration: 1, unit: 'years' as const } },
      { ...laptops[2]! },
      { ...laptops[3]!, warranty: { duration: 24, unit: 'months' as const } }
    ];
    createPagedDynamoMock(pageItems);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const any = await repository.list({ limit: 10, warranty: true });
    const exact = await repository.list({ limit: 10, warrantyMonths: 12 });
    const none = await repository.list({ limit: 10, warranty: false });

    expect(any.items.map((product) => product.id).sort()).toEqual(
      [pageItems[0].id, pageItems[1].id, pageItems[3].id].sort()
    );
    expect(exact.items.map((product) => product.id).sort()).toEqual(
      [pageItems[0].id, pageItems[1].id].sort()
    );
    expect(none.items.map((product) => product.id)).toEqual([pageItems[2].id]);
  });
});

describe('F2.1 — paginación mediante Query sobre category-price-index', () => {
  it('aplica la misma compensación y continuidad por cursor', async () => {
    const mock = createPagedDynamoMock(dataset);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    const first = await repository.list({ category: 'laptop', limit: 2 });
    const second = await repository.list({
      category: 'laptop',
      limit: 2,
      cursor: first.nextCursor!
    });

    expect(mock.calls.every((call) => call.command === 'query')).toBe(true);
    expect(
      mock.calls.every((call) => call.IndexName === 'category-price-index')
    ).toBe(true);

    const combined = [...first.items, ...second.items].map(
      (product) => product.id
    );

    expect(new Set(combined).size).toBe(combined.length);
    expect([...combined].sort()).toEqual([...visibleIds].sort());
    expect(second.nextCursor).toBeUndefined();
  });

  it('no envía ConsistentRead al GSI durante la paginación', async () => {
    const mock = createPagedDynamoMock(dataset);
    const repository = new DynamoProductRepository(createDynamoDbClient(), TABLE);

    await repository.list({ category: 'laptop', limit: 2 });

    expect(mock.calls.every((call) => call.ConsistentRead === undefined)).toBe(
      true
    );
  });
});
