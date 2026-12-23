import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it } from 'vitest';
import { DynamoCatalogCategoryRepository } from '../src/repositories/catalog-category.repository.js';

const NOW = '2026-12-15T00:00:00.000Z';

interface TransactOp {
  Delete?: { Key: Record<string, unknown> };
  Put?: { Item: Record<string, unknown> };
  Update?: { Key: Record<string, unknown> };
}

function itemKey(op: TransactOp): string {
  const key = op.Delete?.Key ?? op.Update?.Key ?? op.Put?.Item;

  if (!key) {
    throw new Error('Operación de transacción sin clave.');
  }

  return `${String(key.pk)}|${String(key.sk)}`;
}

function captureRepository(): {
  repository: DynamoCatalogCategoryRepository;
  transactions: TransactOp[][];
} {
  const transactions: TransactOp[][] = [];

  const documentClient = {
    send: async (command: { input?: { TransactItems?: TransactOp[] } }) => {
      if (command.input?.TransactItems) {
        transactions.push(command.input.TransactItems);
      }

      return {};
    }
  } as unknown as DynamoDBDocumentClient;

  return {
    repository: new DynamoCatalogCategoryRepository(
      {} as DynamoDBClient,
      'TestTable',
      documentClient
    ),
    transactions
  };
}

describe('DynamoCatalogCategoryRepository.moveProduct', () => {
  it('no repite el mismo ítem en la transacción al mover entre categorías', async () => {
    const { repository, transactions } = captureRepository();

    await repository.moveProduct({
      productId: 'com-004',
      fromCategoryId: 'cat-origen',
      toCategoryId: 'cat-destino',
      now: NOW
    });

    expect(transactions).toHaveLength(1);

    const keys = transactions[0]!.map(itemKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(
      expect.arrayContaining([
        'CAT#cat-origen|PROD#com-004',
        'PROD#com-004|CATEGORY',
        'CATEGORY|cat-origen',
        'CAT#cat-destino|PROD#com-004',
        'CATEGORY|cat-destino'
      ])
    );
  });

  it('actualiza la asociación inversa sin borrarla', async () => {
    const { repository, transactions } = captureRepository();

    await repository.moveProduct({
      productId: 'com-004',
      fromCategoryId: 'cat-origen',
      toCategoryId: 'cat-destino',
      now: NOW
    });

    const inverse = transactions[0]!.filter(
      (op) => itemKey(op) === 'PROD#com-004|CATEGORY'
    );

    expect(inverse).toHaveLength(1);
    expect(inverse[0]!.Update).toBeDefined();
    expect(inverse[0]!.Delete).toBeUndefined();
  });

  it('crea la asociación inversa cuando el producto no tenía categoría', async () => {
    const { repository, transactions } = captureRepository();

    await repository.moveProduct({
      productId: 'com-004',
      toCategoryId: 'cat-destino',
      now: NOW
    });

    const keys = transactions[0]!.map(itemKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual([
      'CAT#cat-destino|PROD#com-004',
      'PROD#com-004|CATEGORY',
      'CATEGORY|cat-destino'
    ]);
  });
});
