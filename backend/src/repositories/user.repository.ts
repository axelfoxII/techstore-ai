import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
  type TransactWriteCommandInput
} from '@aws-sdk/lib-dynamodb';
import type { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';
import { AppError } from '../errors.js';
import { userSchema, type User } from '../schemas/user.js';

export interface UserPage {
  items: User[];
  nextCursor?: string;
}

export interface UserReadOptions {
  consistentRead?: boolean;
}

export interface UserRepository {
  getByEmail(email: string, options?: UserReadOptions): Promise<User | null>;
  getByUserId(userId: string): Promise<User | null>;
  list(limit: number, cursor?: string): Promise<UserPage>;
  create(user: User): Promise<void>;
  update(user: User, expectedVersion: number): Promise<void>;
  updateWithAdminCount(
    user: User,
    expectedVersion: number,
    delta: -1 | 1
  ): Promise<void>;
  bootstrapAdmin(user: User): Promise<boolean>;
  getActiveAdminCount(): Promise<number>;
  touchLastLogin(email: string, at: string): Promise<void>;
}

export const ADMIN_GUARD_KEY = 'ADMIN_GUARD';
export const USER_ID_MAP_PREFIX = 'USERID#';

const TABLE = env.USERS_TABLE;

export class EmailAlreadyExistsError extends Error {
  constructor() {
    super('Ya existe un usuario con ese email.');
    this.name = 'EmailAlreadyExistsError';
  }
}

export class UserVersionConflictError extends Error {
  constructor() {
    super('El usuario fue modificado por otra operación.');
    this.name = 'UserVersionConflictError';
  }
}

export class LastAdminProtectedError extends Error {
  constructor() {
    super('No se puede deshabilitar ni degradar al último ADMIN activo.');
    this.name = 'LastAdminProtectedError';
  }
}

export class UserTransactionConflictError extends Error {
  constructor() {
    super('La operación entró en conflicto; reintente.');
    this.name = 'UserTransactionConflictError';
  }
}

export function userIdMapKey(userId: string): string {
  return `${USER_ID_MAP_PREFIX}${userId}`;
}

function toUserItem(user: User): User {
  return { ...user, entity: 'user' };
}

function fromStoredUser(item: Record<string, unknown>): User {
  try {
    return userSchema.parse(item);
  } catch {
    throw new AppError(500, 'INTERNAL_ERROR', 'Datos internos inconsistentes.');
  }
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

    const key = parsed as Record<string, unknown>;

    // La tabla usa `email` como clave primaria; cualquier otro cursor es
    // rechazado antes de enviarlo a DynamoDB.
    if (typeof key.email !== 'string' || key.email.length === 0) {
      throw new Error('cursor inválido');
    }

    return key;
  } catch {
    throw new Error('Cursor inválido');
  }
}

interface CancellationReason {
  Code?: string;
}

function isTransactionCancelled(
  error: unknown
): error is { CancellationReasons?: CancellationReason[] } {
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

function isTransactionConflict(reason: CancellationReason): boolean {
  return (
    reason.Code === 'TransactionConflict' ||
    reason.Code === 'ThrottlingError'
  );
}

export class DynamoUserRepository implements UserRepository {
  private readonly doc: DynamoDBDocumentClient;
  private readonly table: string;

  constructor(client: DynamoDBClient, table: string = TABLE) {
    this.doc = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true }
    });
    this.table = table;
  }

  async getByEmail(
    email: string,
    options: UserReadOptions = {}
  ): Promise<User | null> {
    const result = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { email },
        ConsistentRead: options.consistentRead ?? true
      })
    );

    if (!result.Item || result.Item.entity !== 'user') {
      return null;
    }

    return fromStoredUser(result.Item);
  }

  /**
   * Resolución consistente `userId` -> usuario sin GSI.
   * El modelo aprobado usa `email` como clave primaria; cada usuario tiene un
   * ítem de mapeo en la misma tabla que se lee con `ConsistentRead`.
   */
  async getByUserId(userId: string): Promise<User | null> {
    const mapping = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { email: userIdMapKey(userId) },
        ConsistentRead: true
      })
    );

    if (
      !mapping.Item ||
      mapping.Item.entity !== 'userIdMap' ||
      mapping.Item.userId !== userId ||
      typeof mapping.Item.mappedEmail !== 'string'
    ) {
      return null;
    }

    return this.getByEmail(mapping.Item.mappedEmail, { consistentRead: true });
  }

  async list(limit: number, cursor?: string): Promise<UserPage> {
    let exclusiveStartKey = cursor ? decodeCursor(cursor) : undefined;
    const items: User[] = [];

    while (items.length < limit) {
      const remaining = limit - items.length;
      const result = await this.doc.send(
        new ScanCommand({
          TableName: this.table,
          FilterExpression:
            '(attribute_not_exists(#entity) OR #entity = :user)',
          ExpressionAttributeNames: { '#entity': 'entity' },
          ExpressionAttributeValues: { ':user': 'user' },
          Limit: remaining,
          ConsistentRead: true,
          ...(exclusiveStartKey
            ? { ExclusiveStartKey: exclusiveStartKey }
            : {})
        })
      );

      for (const item of result.Items ?? []) {
        items.push(fromStoredUser(item));
      }

      exclusiveStartKey = result.LastEvaluatedKey;

      if (!exclusiveStartKey) {
        break;
      }
    }

    return {
      items,
      ...(exclusiveStartKey ? { nextCursor: encodeCursor(exclusiveStartKey) } : {})
    };
  }

  async create(user: User): Promise<void> {
    const transactItems: NonNullable<
      TransactWriteCommandInput['TransactItems']
    > = [
      {
        Put: {
          TableName: this.table,
          Item: toUserItem(user),
          ConditionExpression: 'attribute_not_exists(#email)',
          ExpressionAttributeNames: { '#email': 'email' }
        }
      },
      {
        Put: {
          TableName: this.table,
          Item: {
            email: userIdMapKey(user.userId),
            entity: 'userIdMap',
            userId: user.userId,
            mappedEmail: user.email
          },
          ConditionExpression: 'attribute_not_exists(#email)',
          ExpressionAttributeNames: { '#email': 'email' }
        }
      }
    ];

    if (user.role === 'ADMIN') {
      transactItems.push({
        Update: {
          TableName: this.table,
          Key: { email: ADMIN_GUARD_KEY },
          UpdateExpression: 'ADD activeAdmins :one',
          ExpressionAttributeValues: { ':one': 1 }
        }
      });
    }

    try {
      await this.doc.send(
        new TransactWriteCommand({ TransactItems: transactItems })
      );
    } catch (error) {
      if (isTransactionCancelled(error)) {
        const reasons = error.CancellationReasons ?? [];

        if (reasons.some((reason) => reason.Code === 'ConditionalCheckFailed')) {
          throw new EmailAlreadyExistsError();
        }

        if (reasons.some((reason) => isTransactionConflict(reason))) {
          throw new UserTransactionConflictError();
        }
      }

      throw error;
    }
  }

  async update(user: User, expectedVersion: number): Promise<void> {
    try {
      await this.doc.send(
        new PutCommand({
          TableName: this.table,
          Item: toUserItem(user),
          ConditionExpression:
            '#version = :expected AND attribute_exists(#email)',
          ExpressionAttributeNames: {
            '#version': 'version',
            '#email': 'email'
          },
          ExpressionAttributeValues: { ':expected': expectedVersion }
        })
      );
    } catch (error) {
      if (isConditionalCheckFailure(error)) {
        throw new UserVersionConflictError();
      }

      throw error;
    }
  }

  async updateWithAdminCount(
    user: User,
    expectedVersion: number,
    delta: -1 | 1
  ): Promise<void> {
    const guardUpdate =
      delta < 0
        ? {
            Update: {
              TableName: this.table,
              Key: { email: ADMIN_GUARD_KEY },
              UpdateExpression: 'ADD activeAdmins :delta',
              ConditionExpression: 'activeAdmins > :one',
              ExpressionAttributeValues: { ':delta': delta, ':one': 1 }
            }
          }
        : {
            Update: {
              TableName: this.table,
              Key: { email: ADMIN_GUARD_KEY },
              UpdateExpression: 'ADD activeAdmins :delta',
              ExpressionAttributeValues: { ':delta': delta }
            }
          };

    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.table,
                Item: toUserItem(user),
                ConditionExpression:
                  '#version = :expected AND attribute_exists(#email)',
                ExpressionAttributeNames: {
                  '#version': 'version',
                  '#email': 'email'
                },
                ExpressionAttributeValues: { ':expected': expectedVersion }
              }
            },
            guardUpdate
          ]
        })
      );
    } catch (error) {
      if (isTransactionCancelled(error)) {
        const reasons = error.CancellationReasons ?? [];

        if (reasons[1]?.Code === 'ConditionalCheckFailed') {
          throw new LastAdminProtectedError();
        }

        if (reasons[0]?.Code === 'ConditionalCheckFailed') {
          throw new UserVersionConflictError();
        }

        if (reasons.some((reason) => isTransactionConflict(reason))) {
          throw new UserTransactionConflictError();
        }
      }

      throw error;
    }
  }

  /**
   * Crea el primer ADMIN de forma atómica. El guardián `ADMIN_GUARD` evita
   * que dos ejecuciones simultáneas creen administradores duplicados.
   */
  async bootstrapAdmin(user: User): Promise<boolean> {
    try {
      await this.doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.table,
                Item: toUserItem(user),
                ConditionExpression: 'attribute_not_exists(#email)',
                ExpressionAttributeNames: { '#email': 'email' }
              }
            },
            {
              Put: {
                TableName: this.table,
                Item: {
                  email: userIdMapKey(user.userId),
                  entity: 'userIdMap',
                  userId: user.userId,
                  mappedEmail: user.email
                },
                ConditionExpression: 'attribute_not_exists(#email)',
                ExpressionAttributeNames: { '#email': 'email' }
              }
            },
            {
              Put: {
                TableName: this.table,
                Item: {
                  email: ADMIN_GUARD_KEY,
                  entity: 'adminGuard',
                  activeAdmins: 1
                },
                ConditionExpression:
                  'attribute_not_exists(#email) OR #activeAdmins = :zero',
                ExpressionAttributeNames: {
                  '#email': 'email',
                  '#activeAdmins': 'activeAdmins'
                },
                ExpressionAttributeValues: { ':zero': 0 }
              }
            }
          ]
        })
      );

      return true;
    } catch (error) {
      if (isTransactionCancelled(error)) {
        const reasons = error.CancellationReasons ?? [];

        if (reasons.some((reason) => reason.Code === 'ConditionalCheckFailed')) {
          return false;
        }

        if (reasons.some((reason) => isTransactionConflict(reason))) {
          throw new UserTransactionConflictError();
        }
      }

      throw error;
    }
  }

  async getActiveAdminCount(): Promise<number> {
    const result = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { email: ADMIN_GUARD_KEY },
        ConsistentRead: true
      })
    );

    const count = result.Item?.activeAdmins;
    return typeof count === 'number' ? count : 0;
  }

  async touchLastLogin(email: string, at: string): Promise<void> {
    await this.doc.send(
      new UpdateCommand({
        TableName: this.table,
        Key: { email },
        UpdateExpression: 'SET lastLoginAt = :at',
        ConditionExpression: 'attribute_exists(#email)',
        ExpressionAttributeNames: { '#email': 'email' },
        ExpressionAttributeValues: { ':at': at }
      })
    );
  }
}
