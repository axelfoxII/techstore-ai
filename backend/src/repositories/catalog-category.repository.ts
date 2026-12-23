import {
  BatchGetCommand,
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type TransactWriteCommandInput
} from '@aws-sdk/lib-dynamodb';
import type { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';
import {
  normalizeCategoryName,
  UNCATEGORIZED_CATEGORY_ID,
  UNCATEGORIZED_CATEGORY_NAME,
  type CatalogCategoryAssociation,
  type CatalogCategoryAssociationPage,
  type CatalogCategoryPage,
  type CatalogCategoryRecord
} from '../schemas/catalog-category.js';

const TABLE = env.CATALOG_CATEGORIES_TABLE;

const CATEGORY_PARTITION = 'CATEGORY';
const NAME_LOCK_PREFIX = 'CATNAME#';
const CATEGORY_ASSOCIATION_PREFIX = 'CAT#';
const PRODUCT_PARTITION_PREFIX = 'PROD#';
const INVERSE_SORT_KEY = 'CATEGORY';

const MAX_BATCH_GET_ATTEMPTS = 5;

/** Resultado página a página, sin paginación en memoria. */
export interface CatalogCategoryRepository {
  listCategories(limit: number, cursor?: string): Promise<CatalogCategoryPage>;
  getCategory(id: string): Promise<CatalogCategoryRecord | null>;
  findByName(normalizedName: string): Promise<CatalogCategoryRecord | null>;
  getCategoriesByIds(ids: string[]): Promise<Map<string, CatalogCategoryRecord>>;
  createCategory(record: CatalogCategoryRecord): Promise<void>;
  updateCategory(
    record: CatalogCategoryRecord,
    expectedVersion: number,
    previousNormalizedName: string
  ): Promise<void>;
  deleteCategory(
    record: CatalogCategoryRecord,
    expectedVersion: number
  ): Promise<void>;
  listAssociations(
    categoryId: string,
    limit: number,
    cursor?: string
  ): Promise<CatalogCategoryAssociationPage>;
  getAssociationByProduct(
    productId: string
  ): Promise<CatalogCategoryAssociation | null>;
  getAssociationsByProducts(
    productIds: string[]
  ): Promise<Map<string, CatalogCategoryAssociation>>;
  moveProduct(input: MoveProductInput): Promise<void>;
  removeProduct(productId: string): Promise<boolean>;
  recountCategory(categoryId: string): Promise<number>;
  listAllAssociationProductIds(categoryId: string): Promise<string[]>;
  deleteOrphanAssociation(
    categoryId: string,
    productId: string
  ): Promise<void>;
  ensureReserved(): Promise<CatalogCategoryRecord>;
}

export interface MoveProductInput {
  productId: string;
  fromCategoryId?: string;
  toCategoryId: string;
  now: string;
}

export class CatalogCategoryNotFoundError extends Error {
  constructor() {
    super('No existe una categoría con ese identificador.');
    this.name = 'CatalogCategoryNotFoundError';
  }
}

export class CatalogCategoryConflictError extends Error {
  constructor(
    public readonly reason:
      | 'NAME'
      | 'VERSION'
      | 'NOT_EMPTY'
      | 'INACTIVE'
      | 'CONCURRENT'
  ) {
    super('La operación de categoría entró en conflicto.');
    this.name = 'CatalogCategoryConflictError';
  }
}

export class CatalogInvalidCursorError extends Error {
  constructor() {
    super('El cursor no es válido.');
    this.name = 'CatalogInvalidCursorError';
  }
}

type TransactItem = NonNullable<
  TransactWriteCommandInput['TransactItems']
>[number];

function categoryItem(record: CatalogCategoryRecord): Record<string, unknown> {
  return {
    pk: CATEGORY_PARTITION,
    sk: record.id,
    entity: 'CATEGORY',
    categoryId: record.id,
    name: record.name,
    normalizedName: record.normalizedName,
    isActive: record.isActive,
    isReserved: record.isReserved,
    productCount: record.productCount,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

function nameLockItem(normalizedName: string, categoryId: string): Record<string, unknown> {
  return {
    pk: `${NAME_LOCK_PREFIX}${normalizedName}`,
    sk: 'LOCK',
    entity: 'CATEGORY_NAME',
    categoryId
  };
}

function forwardItem(
  categoryId: string,
  productId: string,
  now: string
): Record<string, unknown> {
  return {
    pk: `${CATEGORY_ASSOCIATION_PREFIX}${categoryId}`,
    sk: `PROD#${productId}`,
    entity: 'ASSOCIATION',
    categoryId,
    productId,
    createdAt: now,
    updatedAt: now
  };
}

function inverseItem(
  categoryId: string,
  productId: string,
  now: string
): Record<string, unknown> {
  return {
    pk: `${PRODUCT_PARTITION_PREFIX}${productId}`,
    sk: INVERSE_SORT_KEY,
    entity: 'ASSOCIATION',
    categoryId,
    productId,
    createdAt: now,
    updatedAt: now
  };
}

function fromCategoryItem(item: Record<string, unknown>): CatalogCategoryRecord {
  return {
    id: String(item.categoryId),
    name: String(item.name),
    normalizedName: String(item.normalizedName),
    isActive: item.isActive === true,
    isReserved: item.isReserved === true,
    productCount:
      typeof item.productCount === 'number' ? item.productCount : 0,
    version: typeof item.version === 'number' ? item.version : 0,
    createdAt: String(item.createdAt),
    updatedAt: String(item.updatedAt)
  };
}

function fromAssociationItem(
  item: Record<string, unknown>
): CatalogCategoryAssociation {
  return {
    categoryId: String(item.categoryId),
    productId: String(item.productId),
    createdAt: String(item.createdAt),
    updatedAt: String(item.updatedAt)
  };
}

function encodeCursor(key: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(key), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8')
    );

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('cursor inválido');
    }

    return parsed as Record<string, unknown>;
  } catch {
    throw new CatalogInvalidCursorError();
  }
}

function decodeCategoryCursor(cursor: string): Record<string, unknown> {
  const key = decodeCursor(cursor);

  if (key.pk !== CATEGORY_PARTITION || typeof key.sk !== 'string') {
    throw new CatalogInvalidCursorError();
  }

  return key;
}

function decodeAssociationCursor(
  categoryId: string,
  cursor: string
): Record<string, unknown> {
  const key = decodeCursor(cursor);

  if (
    key.pk !== `${CATEGORY_ASSOCIATION_PREFIX}${categoryId}` ||
    typeof key.sk !== 'string' ||
    !key.sk.startsWith('PROD#')
  ) {
    throw new CatalogInvalidCursorError();
  }

  return key;
}

function isTransactionCancelled(
  error: unknown
): error is { CancellationReasons?: { Code?: string }[] } {
  return (
    error instanceof Error && error.name === 'TransactionCanceledException'
  );
}

function isConditionalCheckFailure(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'ConditionalCheckFailedException'
  );
}

function hasConditionalFailure(
  error: { CancellationReasons?: { Code?: string }[] }
): boolean {
  return (error.CancellationReasons ?? []).some(
    (reason) => reason.Code === 'ConditionalCheckFailed'
  );
}

function hasTransactionConflict(error: {
  CancellationReasons?: { Code?: string }[];
}): boolean {
  return (error.CancellationReasons ?? []).some(
    (reason) =>
      reason.Code === 'TransactionConflict' ||
      reason.Code === 'ThrottlingError'
  );
}

export function createReservedCategoryRecord(
  now: Date = new Date()
): CatalogCategoryRecord {
  const timestamp = now.toISOString();

  return {
    id: UNCATEGORIZED_CATEGORY_ID,
    name: UNCATEGORIZED_CATEGORY_NAME,
    normalizedName: normalizeCategoryName(UNCATEGORIZED_CATEGORY_NAME),
    isActive: true,
    isReserved: true,
    productCount: 0,
    version: 0,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

export class DynamoCatalogCategoryRepository
  implements CatalogCategoryRepository
{
  private readonly doc: DynamoDBDocumentClient;
  private readonly table: string;
  private reservedChecked = false;

  constructor(
    client: DynamoDBClient,
    table: string = TABLE,
    documentClient?: DynamoDBDocumentClient
  ) {
    this.doc =
      documentClient ??
      DynamoDBDocumentClient.from(client, {
        marshallOptions: { removeUndefinedValues: true }
      });
    this.table = table;
  }

  async ensureReserved(): Promise<CatalogCategoryRecord> {
    if (this.reservedChecked) {
      const cached = await this.getCategory(UNCATEGORIZED_CATEGORY_ID);

      if (cached) {
        return cached;
      }

      this.reservedChecked = false;
    }

    const existing = await this.getCategory(UNCATEGORIZED_CATEGORY_ID);

    if (existing) {
      this.reservedChecked = true;
      return existing;
    }

    const record = createReservedCategoryRecord();

    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.table,
                Item: categoryItem(record),
                ConditionExpression: 'attribute_not_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            },
            {
              Put: {
                TableName: this.table,
                Item: nameLockItem(record.normalizedName, record.id),
                ConditionExpression: 'attribute_not_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            }
          ]
        })
      );
    } catch (error) {
      if (isTransactionCancelled(error) && hasConditionalFailure(error)) {
        const found = await this.getCategory(UNCATEGORIZED_CATEGORY_ID);

        if (found) {
          this.reservedChecked = true;
          return found;
        }
      }

      throw error;
    }

    this.reservedChecked = true;
    return record;
  }

  async listCategories(
    limit: number,
    cursor?: string
  ): Promise<CatalogCategoryPage> {
    await this.ensureReserved();

    const result = await this.doc.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: '#pk = :pk',
        ExpressionAttributeNames: { '#pk': 'pk' },
        ExpressionAttributeValues: { ':pk': CATEGORY_PARTITION },
        Limit: limit,
        ConsistentRead: true,
        ...(cursor
          ? { ExclusiveStartKey: decodeCategoryCursor(cursor) }
          : {})
      })
    );

    const items = (result.Items ?? []).map(fromCategoryItem);

    return {
      items: items.map((record) => ({
        id: record.id,
        name: record.name,
        isActive: record.isActive,
        isReserved: record.isReserved,
        productCount: record.productCount,
        version: record.version,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt
      })),
      ...(result.LastEvaluatedKey
        ? { nextCursor: encodeCursor(result.LastEvaluatedKey) }
        : {})
    };
  }

  async getCategory(id: string): Promise<CatalogCategoryRecord | null> {
    const result = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { pk: CATEGORY_PARTITION, sk: id },
        ConsistentRead: true
      })
    );

    return result.Item && result.Item.entity === 'CATEGORY'
      ? fromCategoryItem(result.Item)
      : null;
  }

  async findByName(
    normalizedName: string
  ): Promise<CatalogCategoryRecord | null> {
    const lock = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: {
          pk: `${NAME_LOCK_PREFIX}${normalizedName}`,
          sk: 'LOCK'
        },
        ConsistentRead: true
      })
    );

    if (!lock.Item || typeof lock.Item.categoryId !== 'string') {
      return null;
    }

    return this.getCategory(lock.Item.categoryId);
  }

  async getCategoriesByIds(
    ids: string[]
  ): Promise<Map<string, CatalogCategoryRecord>> {
    const unique = [...new Set(ids)];
    const found = new Map<string, CatalogCategoryRecord>();

    if (unique.length === 0) {
      return found;
    }

    for (let index = 0; index < unique.length; index += 100) {
      const chunk = unique.slice(index, index + 100);
      let pendingKeys: Record<string, unknown>[] = chunk.map((id) => ({
        pk: CATEGORY_PARTITION,
        sk: id
      }));
      let attempts = 0;

      while (pendingKeys.length > 0) {
        if (attempts >= MAX_BATCH_GET_ATTEMPTS) {
          throw new Error('BatchGetItem de categorías no terminó.');
        }

        attempts += 1;

        const result = await this.doc.send(
          new BatchGetCommand({
            RequestItems: {
              [this.table]: { Keys: pendingKeys, ConsistentRead: true }
            }
          })
        );

        for (const item of result.Responses?.[this.table] ?? []) {
          if (item.entity === 'CATEGORY') {
            const record = fromCategoryItem(item);
            found.set(record.id, record);
          }
        }

        pendingKeys = result.UnprocessedKeys?.[this.table]?.Keys ?? [];
      }
    }

    return found;
  }

  async createCategory(record: CatalogCategoryRecord): Promise<void> {
    await this.ensureReserved();

    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.table,
                Item: categoryItem(record),
                ConditionExpression: 'attribute_not_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            },
            {
              Put: {
                TableName: this.table,
                Item: nameLockItem(record.normalizedName, record.id),
                ConditionExpression: 'attribute_not_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            }
          ]
        })
      );
    } catch (error) {
      if (isTransactionCancelled(error)) {
        if (hasConditionalFailure(error)) {
          throw new CatalogCategoryConflictError('NAME');
        }

        if (hasTransactionConflict(error)) {
          throw new CatalogCategoryConflictError('CONCURRENT');
        }
      }

      throw error;
    }
  }

  async updateCategory(
    record: CatalogCategoryRecord,
    expectedVersion: number,
    previousNormalizedName: string
  ): Promise<void> {
    const transactItems: TransactItem[] = [
      {
        Update: {
          TableName: this.table,
          Key: { pk: CATEGORY_PARTITION, sk: record.id },
          UpdateExpression:
            'SET #name = :name, #normalized = :normalized, ' +
            '#active = :active, #updatedAt = :now ADD #version :one',
          ConditionExpression: '#version = :expected AND #reserved = :false',
          ExpressionAttributeNames: {
            '#name': 'name',
            '#normalized': 'normalizedName',
            '#active': 'isActive',
            '#updatedAt': 'updatedAt',
            '#version': 'version',
            '#reserved': 'isReserved'
          },
          ExpressionAttributeValues: {
            ':name': record.name,
            ':normalized': record.normalizedName,
            ':active': record.isActive,
            ':now': record.updatedAt,
            ':expected': expectedVersion,
            ':false': false,
            ':one': 1
          }
        }
      }
    ];

    if (record.normalizedName !== previousNormalizedName) {
      transactItems.unshift(
        {
          Delete: {
            TableName: this.table,
            Key: {
              pk: `${NAME_LOCK_PREFIX}${previousNormalizedName}`,
              sk: 'LOCK'
            },
            ConditionExpression: 'attribute_exists(#pk)',
            ExpressionAttributeNames: { '#pk': 'pk' }
          }
        },
        {
          Put: {
            TableName: this.table,
            Item: nameLockItem(record.normalizedName, record.id),
            ConditionExpression: 'attribute_not_exists(#pk)',
            ExpressionAttributeNames: { '#pk': 'pk' }
          }
        }
      );
    }

    try {
      await this.doc.send(
        new TransactWriteCommand({ TransactItems: transactItems })
      );
    } catch (error) {
      if (isTransactionCancelled(error)) {
        if (hasTransactionConflict(error)) {
          throw new CatalogCategoryConflictError('CONCURRENT');
        }

        if (hasConditionalFailure(error)) {
          // El primer ítem es el candado de nombre; el último es la categoría.
          const reasons = error.CancellationReasons ?? [];

          if (
            record.normalizedName !== previousNormalizedName &&
            reasons[1]?.Code === 'ConditionalCheckFailed'
          ) {
            throw new CatalogCategoryConflictError('NAME');
          }

          throw new CatalogCategoryConflictError('VERSION');
        }
      }

      throw error;
    }
  }

  async deleteCategory(
    record: CatalogCategoryRecord,
    expectedVersion: number
  ): Promise<void> {
    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Delete: {
                TableName: this.table,
                Key: { pk: CATEGORY_PARTITION, sk: record.id },
                ConditionExpression:
                  '#version = :expected AND #count = :zero AND #reserved = :false',
                ExpressionAttributeNames: {
                  '#version': 'version',
                  '#count': 'productCount',
                  '#reserved': 'isReserved'
                },
                ExpressionAttributeValues: {
                  ':expected': expectedVersion,
                  ':zero': 0,
                  ':false': false
                }
              }
            },
            {
              Delete: {
                TableName: this.table,
                Key: {
                  pk: `${NAME_LOCK_PREFIX}${record.normalizedName}`,
                  sk: 'LOCK'
                }
              }
            }
          ]
        })
      );
    } catch (error) {
      if (isTransactionCancelled(error)) {
        if (hasTransactionConflict(error)) {
          throw new CatalogCategoryConflictError('CONCURRENT');
        }

        if (hasConditionalFailure(error)) {
          // La condición combina versión, contador y reserva. Se relee el
          // registro para no confundir un borrado con productos con una
          // edición concurrente.
          const latest = await this.getCategory(record.id);

          if (latest && latest.productCount > 0) {
            throw new CatalogCategoryConflictError('NOT_EMPTY');
          }

          throw new CatalogCategoryConflictError('VERSION');
        }
      }

      throw error;
    }
  }

  async listAssociations(
    categoryId: string,
    limit: number,
    cursor?: string
  ): Promise<CatalogCategoryAssociationPage> {
    const result = await this.doc.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: '#pk = :pk',
        ExpressionAttributeNames: { '#pk': 'pk' },
        ExpressionAttributeValues: {
          ':pk': `${CATEGORY_ASSOCIATION_PREFIX}${categoryId}`
        },
        Limit: limit,
        ConsistentRead: true,
        ...(cursor
          ? { ExclusiveStartKey: decodeAssociationCursor(categoryId, cursor) }
          : {})
      })
    );

    return {
      items: (result.Items ?? [])
        .filter((item) => item.entity === 'ASSOCIATION')
        .map(fromAssociationItem),
      ...(result.LastEvaluatedKey
        ? { nextCursor: encodeCursor(result.LastEvaluatedKey) }
        : {})
    };
  }

  async getAssociationByProduct(
    productId: string
  ): Promise<CatalogCategoryAssociation | null> {
    const result = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { pk: `${PRODUCT_PARTITION_PREFIX}${productId}`, sk: INVERSE_SORT_KEY },
        ConsistentRead: true
      })
    );

    return result.Item && result.Item.entity === 'ASSOCIATION'
      ? fromAssociationItem(result.Item)
      : null;
  }

  async getAssociationsByProducts(
    productIds: string[]
  ): Promise<Map<string, CatalogCategoryAssociation>> {
    const unique = [...new Set(productIds)];
    const found = new Map<string, CatalogCategoryAssociation>();

    if (unique.length === 0) {
      return found;
    }

    for (let index = 0; index < unique.length; index += 100) {
      const chunk = unique.slice(index, index + 100);
      let pendingKeys: Record<string, unknown>[] = chunk.map((productId) => ({
        pk: `${PRODUCT_PARTITION_PREFIX}${productId}`,
        sk: INVERSE_SORT_KEY
      }));
      let attempts = 0;

      while (pendingKeys.length > 0) {
        if (attempts >= MAX_BATCH_GET_ATTEMPTS) {
          throw new Error('BatchGetItem de asociaciones no terminó.');
        }

        attempts += 1;

        const result = await this.doc.send(
          new BatchGetCommand({
            RequestItems: {
              [this.table]: { Keys: pendingKeys, ConsistentRead: true }
            }
          })
        );

        for (const item of result.Responses?.[this.table] ?? []) {
          if (item.entity === 'ASSOCIATION') {
            const association = fromAssociationItem(item);
            found.set(association.productId, association);
          }
        }

        pendingKeys = result.UnprocessedKeys?.[this.table]?.Keys ?? [];
      }
    }

    return found;
  }

  async moveProduct(input: MoveProductInput): Promise<void> {
    if (input.fromCategoryId === input.toCategoryId) {
      return;
    }

    const { productId, fromCategoryId, toCategoryId, now } = input;
    const transactItems: TransactItem[] = [];

    if (fromCategoryId !== undefined) {
      transactItems.push(
        {
          Delete: {
            TableName: this.table,
            Key: {
              pk: `${CATEGORY_ASSOCIATION_PREFIX}${fromCategoryId}`,
              sk: `PROD#${productId}`
            },
            ConditionExpression: 'attribute_exists(#pk)',
            ExpressionAttributeNames: { '#pk': 'pk' }
          }
        },
        {
          Update: {
            TableName: this.table,
            Key: { pk: CATEGORY_PARTITION, sk: fromCategoryId },
            UpdateExpression:
              'SET #updatedAt = :now ADD #count :minusOne, #version :one',
            ConditionExpression:
              'attribute_exists(#pk) AND #count > :zero',
            ExpressionAttributeNames: {
              '#count': 'productCount',
              '#updatedAt': 'updatedAt',
              '#version': 'version',
              '#pk': 'pk'
            },
            ExpressionAttributeValues: {
              ':minusOne': -1,
              ':zero': 0,
              ':now': now,
              ':one': 1
            }
          }
        }
      );
    }

    // DynamoDB prohíbe dos operaciones sobre el mismo ítem en una transacción.
    // La asociación inversa se actualiza (no se borra y se vuelve a crear), de
    // modo que cada ítem aparece una sola vez en el lote.
    const inverseWrite: TransactItem =
      fromCategoryId === undefined
        ? {
            Put: {
              TableName: this.table,
              Item: inverseItem(toCategoryId, productId, now),
              ConditionExpression: 'attribute_not_exists(#pk)',
              ExpressionAttributeNames: { '#pk': 'pk' }
            }
          }
        : {
            Update: {
              TableName: this.table,
              Key: {
                pk: `${PRODUCT_PARTITION_PREFIX}${productId}`,
                sk: INVERSE_SORT_KEY
              },
              UpdateExpression: 'SET #categoryId = :to, #updatedAt = :now',
              ConditionExpression: 'attribute_exists(#pk)',
              ExpressionAttributeNames: {
                '#categoryId': 'categoryId',
                '#updatedAt': 'updatedAt',
                '#pk': 'pk'
              },
              ExpressionAttributeValues: {
                ':to': toCategoryId,
                ':now': now
              }
            }
          };

    transactItems.push(
      {
        Put: {
          TableName: this.table,
          Item: forwardItem(toCategoryId, productId, now),
          ConditionExpression: 'attribute_not_exists(#pk)',
          ExpressionAttributeNames: { '#pk': 'pk' }
        }
      },
      inverseWrite,
      {
        Update: {
          TableName: this.table,
          Key: { pk: CATEGORY_PARTITION, sk: toCategoryId },
          UpdateExpression:
            'SET #updatedAt = :now ADD #count :one, #version :one',
          ConditionExpression:
            'attribute_exists(#pk) AND #active = :true',
          ExpressionAttributeNames: {
            '#count': 'productCount',
            '#updatedAt': 'updatedAt',
            '#version': 'version',
            '#pk': 'pk',
            '#active': 'isActive'
          },
          ExpressionAttributeValues: {
            ':one': 1,
            ':now': now,
            ':true': true
          }
        }
      }
    );

    try {
      await this.doc.send(
        new TransactWriteCommand({ TransactItems: transactItems })
      );
    } catch (error) {
      if (isTransactionCancelled(error)) {
        if (hasTransactionConflict(error)) {
          throw new CatalogCategoryConflictError('CONCURRENT');
        }

        if (hasConditionalFailure(error)) {
          throw new CatalogCategoryConflictError('CONCURRENT');
        }
      }

      throw error;
    }
  }

  async removeProduct(productId: string): Promise<boolean> {
    const association = await this.getAssociationByProduct(productId);

    if (!association) {
      return false;
    }

    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Delete: {
                TableName: this.table,
                Key: {
                  pk: `${CATEGORY_ASSOCIATION_PREFIX}${association.categoryId}`,
                  sk: `PROD#${productId}`
                },
                ConditionExpression: 'attribute_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            },
            {
              Delete: {
                TableName: this.table,
                Key: {
                  pk: `${PRODUCT_PARTITION_PREFIX}${productId}`,
                  sk: INVERSE_SORT_KEY
                },
                ConditionExpression: 'attribute_exists(#pk)',
                ExpressionAttributeNames: { '#pk': 'pk' }
              }
            },
            {
              Update: {
                TableName: this.table,
                Key: { pk: CATEGORY_PARTITION, sk: association.categoryId },
                UpdateExpression: 'ADD #count :minusOne',
                ConditionExpression:
                  'attribute_exists(#pk) AND #count > :zero',
                ExpressionAttributeNames: {
                  '#count': 'productCount',
                  '#pk': 'pk'
                },
                ExpressionAttributeValues: { ':minusOne': -1, ':zero': 0 }
              }
            }
          ]
        })
      );

      return true;
    } catch (error) {
      if (isTransactionCancelled(error) || isConditionalCheckFailure(error)) {
        // La limpieza no debe dejar asociaciones huérfanas aunque el contador
        // haya derivado. Se retiran los dos registros y se deja que el
        // reconciliador recalcule.
        await this.deleteOrphanAssociation(association.categoryId, productId);
        return true;
      }

      throw error;
    }
  }

  async recountCategory(categoryId: string): Promise<number> {
    let exclusiveStartKey: Record<string, unknown> | undefined;
    let count = 0;

    do {
      const result = await this.doc.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: '#pk = :pk',
          ExpressionAttributeNames: { '#pk': 'pk' },
          ExpressionAttributeValues: {
            ':pk': `${CATEGORY_ASSOCIATION_PREFIX}${categoryId}`
          },
          Select: 'COUNT',
          ConsistentRead: true,
          ...(exclusiveStartKey
            ? { ExclusiveStartKey: exclusiveStartKey }
            : {})
        })
      );

      count += result.Count ?? 0;
      exclusiveStartKey = result.LastEvaluatedKey;
    } while (exclusiveStartKey !== undefined);

    try {
      await this.doc.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { pk: CATEGORY_PARTITION, sk: categoryId },
          UpdateExpression:
            'SET #count = :count, #updatedAt = :now ADD #version :one',
          ConditionExpression: 'attribute_exists(#pk)',
          ExpressionAttributeNames: {
            '#count': 'productCount',
            '#updatedAt': 'updatedAt',
            '#version': 'version',
            '#pk': 'pk'
          },
          ExpressionAttributeValues: {
            ':count': count,
            ':now': new Date().toISOString(),
            ':one': 1
          }
        })
      );
    } catch (error) {
      if (isConditionalCheckFailure(error)) {
        throw new CatalogCategoryNotFoundError();
      }

      throw error;
    }

    return count;
  }

  async listAllAssociationProductIds(categoryId: string): Promise<string[]> {
    const ids: string[] = [];
    let exclusiveStartKey: Record<string, unknown> | undefined;

    do {
      const result = await this.doc.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: '#pk = :pk',
          ProjectionExpression: '#productId',
          ExpressionAttributeNames: {
            '#pk': 'pk',
            '#productId': 'productId'
          },
          ExpressionAttributeValues: {
            ':pk': `${CATEGORY_ASSOCIATION_PREFIX}${categoryId}`
          },
          ConsistentRead: true,
          ...(exclusiveStartKey
            ? { ExclusiveStartKey: exclusiveStartKey }
            : {})
        })
      );

      for (const item of result.Items ?? []) {
        if (typeof item.productId === 'string') {
          ids.push(item.productId);
        }
      }

      exclusiveStartKey = result.LastEvaluatedKey;
    } while (exclusiveStartKey !== undefined);

    return ids;
  }

  async deleteOrphanAssociation(
    categoryId: string,
    productId: string
  ): Promise<void> {
    await this.doc.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Delete: {
              TableName: this.table,
              Key: {
                pk: `${CATEGORY_ASSOCIATION_PREFIX}${categoryId}`,
                sk: `PROD#${productId}`
              }
            }
          },
          {
            Delete: {
              TableName: this.table,
              Key: {
                pk: `${PRODUCT_PARTITION_PREFIX}${productId}`,
                sk: INVERSE_SORT_KEY
              }
            }
          }
        ]
      })
    );
  }
}
