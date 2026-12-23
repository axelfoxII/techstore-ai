import 'dotenv/config';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoProducts } from '../src/data/products.js';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import {
  DynamoProductRepository,
  ProductImagesCommittedError,
  ProductVersionConflictError,
  getAttempts,
  interpretUpdateResult,
  toStoredProduct
} from '../src/repositories/product.repository.js';
import type { ProductImage } from '../src/schemas/product.js';

const TABLE = 'TechStoreProductsF23R1Test';
const IMAGES: ProductImage[] = [];
const OPTIONS = {
  expectedVersion: 0,
  updatedAt: '2026-12-06T00:00:00.000Z',
  updatedBy: 'usr-11111111-1111-1111-1111-111111111111'
};

function repository(): DynamoProductRepository {
  return new DynamoProductRepository(createDynamoDbClient(), TABLE);
}

function conditionalError(attempts?: number): Error {
  const error = new Error('condición rechazada');
  error.name = 'ConditionalCheckFailedException';

  if (attempts !== undefined) {
    Object.assign(error, { $metadata: { attempts } });
  }

  return error;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('O2 — clasificación de conflictos y reintentos', () => {
  it('A1. attempts=1 se clasifica como definitivamente no confirmado', async () => {
    vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockRejectedValue(
      conditionalError(1)
    );

    await expect(
      repository().updateImages('lap-001', IMAGES, OPTIONS)
    ).rejects.toMatchObject({
      name: 'ProductVersionConflictError',
      definitelyNotCommitted: true
    });
  });

  it.each([2, 0, undefined])(
    'A2/A3/A5. attempts=%s no se clasifica como no confirmado',
    async (attempts) => {
      vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockRejectedValue(
        conditionalError(attempts)
      );

      await expect(
        repository().updateImages('lap-001', IMAGES, OPTIONS)
      ).rejects.toMatchObject({
        name: 'ProductVersionConflictError',
        definitelyNotCommitted: false
      });
    }
  );

  it('A4. un error sin metadatos no se clasifica como no confirmado', async () => {
    const error = new Error('sin metadatos');
    vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockRejectedValue(error);

    await expect(
      repository().updateImages('lap-001', IMAGES, OPTIONS)
    ).rejects.toBe(error);
  });

  it('getAttempts solo acepta números', () => {
    expect(getAttempts({ $metadata: { attempts: 1 } })).toBe(1);
    expect(getAttempts({ $metadata: { attempts: 2 } })).toBe(2);
    expect(getAttempts({ $metadata: {} })).toBeUndefined();
    expect(getAttempts({})).toBeUndefined();
    expect(getAttempts(new Error('x'))).toBeUndefined();
    expect(getAttempts(null)).toBeUndefined();
  });

  it('ProductVersionConflictError sin opciones es desconocido', () => {
    expect(new ProductVersionConflictError().definitelyNotCommitted).toBe(false);
    expect(
      new ProductVersionConflictError({ definitelyNotCommitted: true })
        .definitelyNotCommitted
    ).toBe(true);
  });
});

describe('ProductImagesCommittedError — respuesta confirmada ilegible', () => {
  it('R1-R4. falta Attributes y la escritura se considera confirmada', async () => {
    vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockResolvedValue(
      {} as never
    );

    await expect(
      repository().updateImages('lap-001', IMAGES, OPTIONS)
    ).rejects.toMatchObject({
      name: 'ProductImagesCommittedError',
      productId: 'lap-001',
      images: IMAGES
    });
  });

  it('R1-R5. un parseo fallido conserva la causa y las imágenes', () => {
    let captured: unknown;

    try {
      interpretUpdateResult('lap-001', IMAGES, {
        Attributes: { id: 'lap-001' }
      });
    } catch (error) {
      captured = error;
    }

    expect(captured).toBeInstanceOf(ProductImagesCommittedError);
    const committed = captured as ProductImagesCommittedError;
    expect(committed.images).toBe(IMAGES);
    expect(committed.cause).toBeDefined();
  });

  it('interpreta correctamente una respuesta válida', () => {
    const product = {
      ...demoProducts[0]!,
      images: [],
      version: 0
    };

    const parsed = interpretUpdateResult('lap-001', IMAGES, {
      Attributes: toStoredProduct(product)
    });

    expect(parsed.id).toBe(product.id);
    expect(parsed.images).toEqual([]);
  });

  it('R1-R6. un error de red se propaga sin envolver', async () => {
    const networkError = new Error('timeout');
    vi.spyOn(DynamoDBDocumentClient.prototype, 'send').mockRejectedValue(
      networkError
    );

    await expect(
      repository().updateImages('lap-001', IMAGES, OPTIONS)
    ).rejects.toBe(networkError);
  });
});
