import 'dotenv/config';
import {
  CreateTableCommand,
  DescribeTableCommand,
  UpdateTimeToLiveCommand,
  waitUntilTableExists,
  type DynamoDBClient
} from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';

interface TableDefinition {
  name: string;
  keyAttribute: string;
}

async function tableExists(
  client: DynamoDBClient,
  name: string
): Promise<boolean> {
  try {
    await client.send(new DescribeTableCommand({ TableName: name }));
    return true;
  } catch (error) {
    const errorName = error instanceof Error ? error.name : '';

    if (errorName === 'ResourceNotFoundException') {
      return false;
    }

    throw error;
  }
}

async function createTable(
  client: DynamoDBClient,
  definition: TableDefinition
): Promise<void> {
  const { name, keyAttribute } = definition;

  if (await tableExists(client, name)) {
    console.log(`[db:setup-users] La tabla ${name} ya existe.`);
    return;
  }

  console.log(`[db:setup-users] Creando tabla ${name}...`);

  await client.send(
    new CreateTableCommand({
      TableName: name,
      AttributeDefinitions: [
        { AttributeName: keyAttribute, AttributeType: 'S' }
      ],
      KeySchema: [{ AttributeName: keyAttribute, KeyType: 'HASH' }],
      BillingMode: 'PAY_PER_REQUEST'
    })
  );

  await waitUntilTableExists(
    { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
    { TableName: name }
  );

  console.log(`[db:setup-users] Tabla ${name} creada.`);
}

/**
 * Configura el TTL de `TechStoreSessions`. El TTL es solo limpieza: la
 * expiración real se valida en código con `expiresAt` (OD-05/OD-11).
 */
async function enableSessionsTtl(
  client: DynamoDBClient,
  table: string
): Promise<void> {
  try {
    await client.send(
      new UpdateTimeToLiveCommand({
        TableName: table,
        TimeToLiveSpecification: {
          AttributeName: 'expiresAt',
          Enabled: true
        }
      })
    );
    console.log(`[db:setup-users] TTL habilitado en ${table}.expiresAt.`);
  } catch (error) {
    console.warn(
      `[db:setup-users] No se pudo habilitar TTL en ${table}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

async function main(): Promise<void> {
  const client = createDynamoDbClient();

  await createTable(client, {
    name: env.USERS_TABLE,
    keyAttribute: 'email'
  });
  await createTable(client, {
    name: env.SESSIONS_TABLE,
    keyAttribute: 'sessionId'
  });
  await enableSessionsTtl(client, env.SESSIONS_TABLE);
}

main().catch((error: unknown) => {
  console.error(
    '[db:setup-users] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
