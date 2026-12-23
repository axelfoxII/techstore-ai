import 'dotenv/config';
import {
  DescribeTableCommand,
  ListTablesCommand
} from '@aws-sdk/client-dynamodb';
import {
  BatchGetCommand,
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  ScanCommand
} from '@aws-sdk/lib-dynamodb';
import { env } from '../config/env.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';

const table = env.PRODUCTS_TABLE;
const checks: Array<{ name: string; ok: boolean; detail: string }> = [];

function record(name: string, ok: boolean, detail: string): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
}

async function main(): Promise<void> {
  const client = createDynamoDbClient();
  const doc = DynamoDBDocumentClient.from(client, {
    marshallOptions: { removeUndefinedValues: true }
  });

  try {
    const tables = await doc.send(new ListTablesCommand({}));
    record(
      'ListTables',
      true,
      `HTTP 200, ${tables.TableNames?.length ?? 0} tabla(s)`
    );
  } catch (error) {
    record('ListTables', false, error instanceof Error ? error.message : 'error');
  }

  try {
    const described = await client.send(
      new DescribeTableCommand({ TableName: table })
    );
    record(
      'DescribeTable',
      described.Table?.TableStatus === 'ACTIVE',
      `estado=${described.Table?.TableStatus}`
    );
  } catch (error) {
    record('DescribeTable', false, error instanceof Error ? error.message : 'error');
  }

  try {
    const result = await doc.send(
      new GetCommand({ TableName: table, Key: { id: 'lap-002' } })
    );
    record(
      'GetItem lap-002',
      result.Item?.name === 'TechBook Pro 14',
      `name=${String(result.Item?.name)} price=${String(result.Item?.price)}`
    );
  } catch (error) {
    record('GetItem lap-002', false, error instanceof Error ? error.message : 'error');
  }

  try {
    const result = await doc.send(
      new QueryCommand({
        TableName: table,
        IndexName: 'category-price-index',
        KeyConditionExpression:
          '#category = :category AND #price <= :maxPrice',
        ExpressionAttributeNames: {
          '#category': 'category',
          '#price': 'price'
        },
        ExpressionAttributeValues: {
          ':category': 'laptop',
          ':maxPrice': 700
        },
        Limit: 10
      })
    );

    const names = (result.Items ?? []).map((item) => item.name);
    record(
      'Query laptops <= 700 USD',
      names.length > 0 && names.every((name) => typeof name === 'string'),
      `${names.length} resultado(s): ${names.join(', ')}`
    );
  } catch (error) {
    record(
      'Query laptops <= 700 USD',
      false,
      error instanceof Error ? error.message : 'error'
    );
  }

  try {
    const result = await doc.send(
      new ScanCommand({
        TableName: table,
        FilterExpression: '#category = :category AND #stock = :zero',
        ExpressionAttributeNames: {
          '#category': 'category',
          '#stock': 'stock'
        },
        ExpressionAttributeValues: { ':category': 'peripheral', ':zero': 0 },
        Limit: 50
      })
    );

    record(
      'Scan periféricos agotados',
      (result.Items ?? []).some((item) => item.id === 'per-006'),
      `${result.Items?.length ?? 0} resultado(s)`
    );
  } catch (error) {
    record(
      'Scan periféricos agotados',
      false,
      error instanceof Error ? error.message : 'error'
    );
  }

  try {
    const result = await doc.send(
      new BatchGetCommand({
        RequestItems: {
          [table]: { Keys: [{ id: 'lap-002' }, { id: 'mon-002' }] }
        }
      })
    );
    record(
      'BatchGetItem 2 IDs',
      (result.Responses?.[table]?.length ?? 0) === 2,
      `${result.Responses?.[table]?.length ?? 0} producto(s)`
    );
  } catch (error) {
    record(
      'BatchGetItem 2 IDs',
      false,
      error instanceof Error ? error.message : 'error'
    );
  }

  const failed = checks.filter((check) => !check.ok);
  console.log(
    `\n[db:verify] ${checks.length - failed.length}/${checks.length} comprobaciones correctas.`
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    '[db:verify] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
