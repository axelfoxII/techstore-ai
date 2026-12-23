import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import {
  CreateTableCommand,
  DescribeTableCommand,
  waitUntilTableExists
} from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  ScanCommand
} from '@aws-sdk/lib-dynamodb';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDynamoDbClient } from '../src/repositories/dynamodb.js';
import { DynamoSessionRepository } from '../src/repositories/session.repository.js';
import {
  DynamoUserRepository,
  EmailAlreadyExistsError,
  LastAdminProtectedError
} from '../src/repositories/user.repository.js';
import { AuthService } from '../src/services/auth.service.js';
import { hashPassword } from '../src/services/password.js';
import type { User } from '../src/schemas/user.js';

const USERS_TABLE = 'TechStoreUsersTest';
const SESSIONS_TABLE = 'TechStoreSessionsTest';
const SYSTEM = 'usr-00000000-0000-0000-0000-000000000000';

/**
 * A-03: guard obligatorio. Estas pruebas crean y vacían tablas, por lo que
 * solo pueden ejecutarse contra DynamoDB Local o un entorno de pruebas
 * explícitamente autorizado. Si el guard falla, se detiene antes de instanciar
 * el cliente y de tocar cualquier tabla.
 */
function assertIsolatedTestTarget(): void {
  const endpoint = process.env.AWS_ENDPOINT_URL ?? '';
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  let host = '';

  try {
    host = new URL(endpoint).hostname.toLowerCase();
  } catch {
    host = '';
  }

  const isLoopback =
    host === '127.0.0.1' || host === 'localhost' || host === '::1';
  const isDynamoLocal =
    isLoopback && !endpoint.toLowerCase().includes('amazonaws.com');
  const looksLikeAws = endpoint.toLowerCase().includes('amazonaws.com');
  const explicitlyAllowed =
    process.env.INTEGRATION_TESTS_ALLOWED === 'true' &&
    nodeEnv === 'test' &&
    endpoint.length > 0 &&
    !looksLikeAws;

  if (!isDynamoLocal && !explicitlyAllowed) {
    throw new Error(
      'A-03 ABORTADO: las pruebas de integración destructivas solo pueden ' +
        'ejecutarse contra DynamoDB Local o un entorno de pruebas validado. ' +
        `AWS_ENDPOINT_URL='${endpoint || '(vacío)'}', NODE_ENV='${nodeEnv}'.`
    );
  }

  for (const [label, table] of [
    ['usuarios', USERS_TABLE],
    ['sesiones', SESSIONS_TABLE]
  ]) {
    if (!/(Restore|Test)$/.test(table)) {
      throw new Error(
        `A-03 ABORTADO: la tabla de ${label} '${table}' no es de pruebas.`
      );
    }
  }
}

assertIsolatedTestTarget();

const client = createDynamoDbClient();
const doc = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true }
});

let passwordHash: string;

async function ensureTable(name: string, key: string): Promise<void> {
  try {
    await client.send(new DescribeTableCommand({ TableName: name }));
    return;
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'ResourceNotFoundException') {
      throw error;
    }
  }

  await client.send(
    new CreateTableCommand({
      TableName: name,
      AttributeDefinitions: [{ AttributeName: key, AttributeType: 'S' }],
      KeySchema: [{ AttributeName: key, KeyType: 'HASH' }],
      BillingMode: 'PAY_PER_REQUEST'
    })
  );
  await waitUntilTableExists(
    { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
    { TableName: name }
  );
}

async function clearTable(name: string): Promise<void> {
  let lastKey: Record<string, unknown> | undefined;

  do {
    const page = await doc.send(
      new ScanCommand({
        TableName: name,
        ProjectionExpression: '#k',
        ExpressionAttributeNames: { '#k': name === USERS_TABLE ? 'email' : 'sessionId' },
        ...(lastKey ? { ExclusiveStartKey: lastKey } : {})
      })
    );

    const requests = (page.Items ?? []).map((item) => ({
      DeleteRequest: {
        Key: { [name === USERS_TABLE ? 'email' : 'sessionId']: item.email ?? item.sessionId }
      }
    }));

    for (let index = 0; index < requests.length; index += 25) {
      const chunk = requests.slice(index, index + 25);
      if (chunk.length > 0) {
        await doc.send(
          new BatchWriteCommand({ RequestItems: { [name]: chunk } })
        );
      }
    }

    lastKey = page.LastEvaluatedKey;
  } while (lastKey);
}

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date().toISOString();
  return {
    email: `user-${randomUUID()}@techstore.test`,
    userId: `usr-${randomUUID()}`,
    displayName: 'Usuario Test',
    passwordHash,
    role: 'USER',
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
    createdBy: SYSTEM,
    updatedBy: SYSTEM,
    version: 0,
    entity: 'user',
    ...overrides
  };
}

beforeAll(async () => {
  passwordHash = await hashPassword('integration-password-123');
  await ensureTable(USERS_TABLE, 'email');
  await ensureTable(SESSIONS_TABLE, 'sessionId');
});

beforeEach(async () => {
  await clearTable(USERS_TABLE);
  await clearTable(SESSIONS_TABLE);
});

afterAll(async () => {
  await clearTable(USERS_TABLE);
  await clearTable(SESSIONS_TABLE);
});

function buildRepositories() {
  return {
    users: new DynamoUserRepository(client, USERS_TABLE),
    sessions: new DynamoSessionRepository(client, SESSIONS_TABLE)
  };
}

describe('DynamoUserRepository (TechStoreUsersTest)', () => {
  it('crea usuario y resuelve email y userId con lectura consistente', async () => {
    const { users } = buildRepositories();
    const user = makeUser({ email: 'consistente@techstore.test' });

    await users.create(user);

    const byEmail = await users.getByEmail('consistente@techstore.test');
    const byId = await users.getByUserId(user.userId);

    expect(byEmail).toMatchObject({ email: user.email, role: 'USER' });
    expect(byId).toMatchObject({ userId: user.userId, email: user.email });
  });

  it('rechaza email duplicado dentro de la transacción', async () => {
    const { users } = buildRepositories();
    const user = makeUser({ email: 'duplicado@techstore.test' });

    await users.create(user);

    await expect(
      users.create(makeUser({ email: 'duplicado@techstore.test' }))
    ).rejects.toBeInstanceOf(EmailAlreadyExistsError);
  });

  it('protege al último ADMIN activo con el guardián', async () => {
    const { users } = buildRepositories();
    const admin = makeUser({ role: 'ADMIN' });

    expect(await users.bootstrapAdmin(admin)).toBe(true);
    expect(await users.getActiveAdminCount()).toBe(1);

    const stored = await users.getByUserId(admin.userId);
    if (!stored) {
      throw new Error('admin esperado');
    }

    await expect(
      users.updateWithAdminCount(
        {
          ...stored,
          role: 'USER',
          status: 'ACTIVE',
          version: stored.version + 1
        },
        stored.version,
        -1
      )
    ).rejects.toBeInstanceOf(LastAdminProtectedError);

    expect(await users.getActiveAdminCount()).toBe(1);
  });

  it('permite deshabilitar un ADMIN cuando queda otro activo', async () => {
    const { users } = buildRepositories();
    const first = makeUser({ role: 'ADMIN' });
    const second = makeUser({ role: 'ADMIN' });

    expect(await users.bootstrapAdmin(first)).toBe(true);
    await users.create(second);
    expect(await users.getActiveAdminCount()).toBe(2);

    const stored = await users.getByUserId(second.userId);
    if (!stored) {
      throw new Error('admin esperado');
    }

    await users.updateWithAdminCount(
      {
        ...stored,
        status: 'DISABLED',
        version: stored.version + 1
      },
      stored.version,
      -1
    );

    expect(await users.getActiveAdminCount()).toBe(1);
  });

  it('serializa bootstraps concurrentes: solo uno crea ADMIN', async () => {
    const { users } = buildRepositories();
    const candidates = Array.from({ length: 5 }, () =>
      makeUser({ role: 'ADMIN' })
    );

    const results = await Promise.all(
      candidates.map((candidate) => users.bootstrapAdmin(candidate))
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await users.getActiveAdminCount()).toBe(1);
  });
});

describe('DynamoSessionRepository (TechStoreSessionsTest)', () => {
  it('guarda expiresAt numérico, resuelve y revoca la sesión', async () => {
    const { sessions } = buildRepositories();
    const sessionId = `session-${randomUUID()}`;
    const userId = `usr-${randomUUID()}`;
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;

    await sessions.create({
      sessionId,
      userId,
      email: 'session@techstore.test',
      createdAt: new Date().toISOString(),
      expiresAt,
      entity: 'session'
    });

    const stored = await sessions.getById(sessionId);
    expect(stored).toMatchObject({ sessionId, userId, expiresAt });

    await sessions.revoke(sessionId, new Date().toISOString());
    const revoked = await sessions.getById(sessionId);
    expect(revoked?.revokedAt).toBeDefined();
  });

  it('revoca todas las sesiones vigentes de un usuario', async () => {
    const { sessions } = buildRepositories();
    const userId = `usr-${randomUUID()}`;
    const now = new Date().toISOString();

    for (let index = 0; index < 3; index += 1) {
      await sessions.create({
        sessionId: `session-${randomUUID()}`,
        userId,
        email: 'session@techstore.test',
        createdAt: now,
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        entity: 'session'
      });
    }

    expect(await sessions.revokeAllForUser(userId, now)).toBe(3);
    expect(await sessions.revokeAllForUser(userId, now)).toBe(0);
  });

  it('AuthService inicia sesión real y rechaza una sesión expirada', async () => {
    const { users, sessions } = buildRepositories();
    const auth = new AuthService({
      userRepository: users,
      sessionRepository: sessions,
      ttlMinutes: 480
    });
    const user = makeUser({ email: 'login@techstore.test' });
    await users.create(user);

    const result = await auth.login('login@techstore.test', 'integration-password-123');
    expect(result.expiresAt).toBeGreaterThan(Math.floor(Date.now() / 1000));

    const authenticated = await auth.authenticate(result.sessionId);
    expect(authenticated.userId).toBe(user.userId);

    const stored = await sessions.getById(result.sessionId);
    if (!stored) {
      throw new Error('sesión esperada');
    }

    await sessions.create({
      ...stored,
      expiresAt: Math.floor(Date.now() / 1000) - 1
    });

    await expect(auth.authenticate(result.sessionId)).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHENTICATED'
    });
  });
});
