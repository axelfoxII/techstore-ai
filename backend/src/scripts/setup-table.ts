import 'dotenv/config';
import {
  CreateTableCommand,
  DescribeTableCommand,
  waitUntilTableExists,
  type DynamoDBClient
} from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';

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

async function createProductsTable(client: DynamoDBClient): Promise<void> {
  const table = env.PRODUCTS_TABLE;

  if (await tableExists(client, table)) {
    console.log(`[db:setup] La tabla ${table} ya existe.`);
    return;
  }

  console.log(`[db:setup] Creando tabla ${table}...`);

  await client.send(
    new CreateTableCommand({
      TableName: table,
      AttributeDefinitions: [
        { AttributeName: 'id', AttributeType: 'S' },
        { AttributeName: 'category', AttributeType: 'S' },
        { AttributeName: 'price', AttributeType: 'N' }
      ],
      KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: [
        {
          IndexName: 'category-price-index',
          KeySchema: [
            { AttributeName: 'category', KeyType: 'HASH' },
            { AttributeName: 'price', KeyType: 'RANGE' }
          ],
          Projection: { ProjectionType: 'ALL' }
        }
      ],
      BillingMode: 'PAY_PER_REQUEST'
    })
  );

  await waitUntilTableExists(
    { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
    { TableName: table }
  );

  console.log(`[db:setup] Tabla ${table} creada.`);
}

/**
 * Tabla de categorías comerciales y asociaciones producto–categoría.
 * Claves genéricas `pk`/`sk` para consultar por categoría y por producto sin
 * índices secundarios.
 */
async function createCatalogCategoriesTable(
  client: DynamoDBClient
): Promise<void> {
  const table = env.CATALOG_CATEGORIES_TABLE;

  if (await tableExists(client, table)) {
    console.log(`[db:setup] La tabla ${table} ya existe.`);
    return;
  }

  console.log(`[db:setup] Creando tabla ${table}...`);

  await client.send(
    new CreateTableCommand({
      TableName: table,
      AttributeDefinitions: [
        { AttributeName: 'pk', AttributeType: 'S' },
        { AttributeName: 'sk', AttributeType: 'S' }
      ],
      KeySchema: [
        { AttributeName: 'pk', KeyType: 'HASH' },
        { AttributeName: 'sk', KeyType: 'RANGE' }
      ],
      BillingMode: 'PAY_PER_REQUEST'
    })
  );

  await waitUntilTableExists(
    { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
    { TableName: table }
  );

  console.log(`[db:setup] Tabla ${table} creada.`);
}

async function main(): Promise<void> {
  const client = createDynamoDbClient();

  await createProductsTable(client);
  await createCatalogCategoriesTable(client);
}

main().catch((error: unknown) => {
  console.error('[db:setup] Error:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
