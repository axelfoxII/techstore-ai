#!/usr/bin/env node
/**
 * Restauración lógica a una tabla AISLADA. Nunca escribe en la tabla origen.
 * Se niega a operar si la tabla destino ya existe.
 */
import { CreateTableCommand } from '@aws-sdk/client-dynamodb';
import { BatchWriteCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import {
  canonicalNdjson,
  createClient,
  createDoc,
  describeTable,
  listTables,
  readEnv,
  sha256,
  summarize,
  validateItems,
  verifyBackupDir
} from './lib.mjs';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const hasFlag = (name) => process.argv.includes(`--${name}`);

const dir = arg('dir');
const targetTable = arg('table');
const expectedHash = arg('expect-hash');

if (!dir || !targetTable) {
  console.error('Uso: restore-logical.mjs --dir <respaldo> --table <tabla-aislada> [--expect-hash <sha256>]');
  process.exit(3);
}

function fail(reason, detail = {}) {
  console.log(
    JSON.stringify(
      { status: 'FAIL', reason, ...detail, timestamp: new Date().toISOString() },
      null,
      2
    )
  );
  process.exit(2);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  const verified = verifyBackupDir(dir);

  if (!verified.valid) {
    fail('RESPALDO_INVALIDO', { errors: verified.errors });
  }

  if (expectedHash && expectedHash !== verified.hashes.canonicalSha256) {
    fail('HASH_ESPERADO_NO_COINCIDE', {
      expectedHash,
      actual: verified.hashes.canonicalSha256
    });
  }

  const env = readEnv();
  const sourceTable = env.PRODUCTS_TABLE || 'TechStoreProducts';

  if (targetTable === sourceTable) {
    fail('TABLA_DESTINO_ES_LA_PRINCIPAL', { targetTable });
  }

  if (!/(Restore|Test)$/i.test(targetTable)) {
    fail('TABLA_DESTINO_NO_AISLADA', { targetTable });
  }

  const client = createClient(env);
  const doc = createDoc(client);

  const existing = await listTables(client);
  if (existing.includes(targetTable)) {
    fail('TABLA_DESTINO_YA_EXISTE', { targetTable });
  }

  const metadata = verified.metadata;
  const attributeDefinitions = metadata.attributeDefinitions;
  const keySchema = metadata.keySchema;
  const gsi = (metadata.globalSecondaryIndexes ?? []).map((index) => ({
    IndexName: index.indexName,
    KeySchema: index.keySchema,
    Projection: index.projection ?? { ProjectionType: 'ALL' }
  }));

  const createStarted = Date.now();
  await client.send(
    new CreateTableCommand({
      TableName: targetTable,
      AttributeDefinitions: attributeDefinitions,
      KeySchema: keySchema,
      ...(gsi.length ? { GlobalSecondaryIndexes: gsi } : {}),
      BillingMode: 'PAY_PER_REQUEST'
    })
  );

  let transitions = [];
  let last = '';
  let described;

  for (let attempt = 0; attempt < 600; attempt += 1) {
    described = await describeTable(client, targetTable);
    const status = described.Table?.TableStatus ?? 'UNKNOWN';
    const indexStatus =
      described.Table?.GlobalSecondaryIndexes?.[0]?.IndexStatus ?? 'UNKNOWN';
    const snapshot = `${status}/${indexStatus}`;

    if (snapshot !== last) {
      transitions.push(`${Date.now() - createStarted}ms ${snapshot}`);
      last = snapshot;
    }

    if (status === 'ACTIVE' && (gsi.length === 0 || indexStatus === 'ACTIVE')) {
      break;
    }

    await sleep(100);
  }

  if (described?.Table?.TableStatus !== 'ACTIVE') {
    fail('TABLA_NO_ACTIVA', { targetTable, transitions });
  }

  const importStarted = Date.now();
  let pending = verified.items.map((item) => ({ PutRequest: { Item: item } }));
  let attempts = 0;
  let written = 0;

  while (pending.length > 0 && attempts < 12) {
    attempts += 1;
    const chunk = pending.slice(0, 25);
    const result = await doc.send(
      new BatchWriteCommand({ RequestItems: { [targetTable]: chunk } })
    );
    const unprocessed = result.UnprocessedItems?.[targetTable] ?? [];

    written += chunk.length - unprocessed.length;
    pending = [...unprocessed, ...pending.slice(25)];

    if (pending.length > 0) {
      await sleep(100 * attempts);
    }
  }

  if (pending.length > 0) {
    fail('ESCRITURA_INCOMPLETA', { written, pending: pending.length, attempts });
  }

  const restored = [];
  let lastKey;
  do {
    const page = await doc.send(
      new ScanCommand({
        TableName: targetTable,
        ...(lastKey ? { ExclusiveStartKey: lastKey } : {})
      })
    );
    restored.push(...(page.Items ?? []));
    lastKey = page.LastEvaluatedKey;
  } while (lastKey);

  const restoredHash = sha256(canonicalNdjson(restored));
  const validation = validateItems(restored);

  if (!validation.valid) {
    fail('VALIDACION_POST_RESTAURACION', { errors: validation.errors });
  }

  if (restoredHash !== verified.hashes.canonicalSha256) {
    fail('HASH_POST_RESTAURACION_NO_COINCIDE', {
      expected: verified.hashes.canonicalSha256,
      actual: restoredHash
    });
  }

  const indexName = verified.manifest?.table?.gsi?.[0];
  let gsiCount = null;

  if (indexName) {
    const query = await doc.send(
      new QueryCommand({
        TableName: targetTable,
        IndexName: indexName,
        KeyConditionExpression: '#category = :category',
        ExpressionAttributeNames: { '#category': 'category' },
        ExpressionAttributeValues: { ':category': 'laptop' }
      })
    );
    gsiCount = (query.Items ?? []).length;
  }

  const smoke = await doc.send(
    new ScanCommand({
      TableName: targetTable,
      FilterExpression: '#id IN (:a, :b, :c)',
      ExpressionAttributeNames: { '#id': 'id' },
      ExpressionAttributeValues: {
        ':a': 'lap-002',
        ':b': 'mon-002',
        ':c': 'per-006'
      }
    })
  );

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        targetTable,
        sourceBackup: dir,
        createMs: importStarted - createStarted,
        importMs: Date.now() - importStarted,
        transitions,
        attempted: verified.items.length,
        written,
        attempts,
        restoredCount: restored.length,
        uniqueIds: new Set(restored.map((item) => item.id)).size,
        canonicalSha256: restoredHash,
        expectedSha256: verified.hashes.canonicalSha256,
        gsi: indexName ? { name: indexName, laptops: gsiCount } : null,
        summary: summarize(restored),
        smoke: (smoke.Items ?? [])
          .map((item) => ({ id: item.id, name: item.name, price: item.price, stock: item.stock }))
          .sort((a, b) => a.id.localeCompare(b.id))
      },
      null,
      2
    )
  );
} catch (error) {
  fail('EXCEPCION', { message: error?.message ?? String(error) });
}
