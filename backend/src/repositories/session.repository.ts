import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand
} from '@aws-sdk/lib-dynamodb';
import type { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';
import { AppError } from '../errors.js';
import { sessionSchema, type Session } from '../schemas/session.js';

export interface SessionRepository {
  create(session: Session): Promise<void>;
  getById(sessionId: string): Promise<Session | null>;
  revoke(sessionId: string, at: string): Promise<void>;
  revokeAllForUser(userId: string, at: string): Promise<number>;
}

const TABLE = env.SESSIONS_TABLE;

function fromStoredSession(item: Record<string, unknown>): Session {
  try {
    return sessionSchema.parse(item);
  } catch {
    throw new AppError(500, 'INTERNAL_ERROR', 'Datos internos inconsistentes.');
  }
}

function isConditionalCheckFailure(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'ConditionalCheckFailedException'
  );
}

export class DynamoSessionRepository implements SessionRepository {
  private readonly doc: DynamoDBDocumentClient;
  private readonly table: string;

  constructor(client: DynamoDBClient, table: string = TABLE) {
    this.doc = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true }
    });
    this.table = table;
  }

  async create(session: Session): Promise<void> {
    await this.doc.send(
      new PutCommand({
        TableName: this.table,
        Item: { ...session, entity: 'session' }
      })
    );
  }

  async getById(sessionId: string): Promise<Session | null> {
    const result = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { sessionId },
        ConsistentRead: true
      })
    );

    if (!result.Item || result.Item.entity !== 'session') {
      return null;
    }

    return fromStoredSession(result.Item);
  }

  async revoke(sessionId: string, at: string): Promise<void> {
    try {
      await this.doc.send(
        new UpdateCommand({
          TableName: this.table,
          Key: { sessionId },
          UpdateExpression: 'SET revokedAt = :at',
          ConditionExpression: 'attribute_exists(#sessionId)',
          ExpressionAttributeNames: { '#sessionId': 'sessionId' },
          ExpressionAttributeValues: { ':at': at }
        })
      );
    } catch (error) {
      if (!isConditionalCheckFailure(error)) {
        throw error;
      }
    }
  }

  async revokeAllForUser(userId: string, at: string): Promise<number> {
    let lastKey: Record<string, unknown> | undefined;
    let revoked = 0;

    do {
      const page = await this.doc.send(
        new ScanCommand({
          TableName: this.table,
          FilterExpression:
            '#userId = :userId AND attribute_not_exists(#revokedAt)',
          ExpressionAttributeNames: {
            '#userId': 'userId',
            '#revokedAt': 'revokedAt'
          },
          ExpressionAttributeValues: { ':userId': userId },
          ConsistentRead: true,
          ...(lastKey ? { ExclusiveStartKey: lastKey } : {})
        })
      );

      for (const item of page.Items ?? []) {
        if (typeof item.sessionId !== 'string') {
          continue;
        }

        await this.revoke(item.sessionId, at);
        revoked += 1;
      }

      lastKey = page.LastEvaluatedKey;
    } while (lastKey);

    return revoked;
  }
}
