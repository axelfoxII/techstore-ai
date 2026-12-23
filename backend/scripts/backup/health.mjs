#!/usr/bin/env node
/** Comprobación de salud del catálogo: DescribeTable + Scan + hash canónico. */
import {
  canonicalNdjson,
  createClient,
  createDoc,
  describeTable,
  readEnv,
  scanAll,
  sha256
} from './lib.mjs';

try {
  const env = readEnv();
  const table = env.PRODUCTS_TABLE || 'TechStoreProducts';
  const client = createClient(env);
  const doc = createDoc(client);
  const described = await describeTable(client, table);
  const items = await scanAll(doc, table);
  const hash = sha256(canonicalNdjson(items));
  const indexStatus = described.Table?.GlobalSecondaryIndexes?.[0]?.IndexStatus;

  const ok =
    described.Table?.TableStatus === 'ACTIVE' &&
    indexStatus === 'ACTIVE' &&
    items.length === 24;

  console.log(
    JSON.stringify(
      {
        status: ok ? 'PASS' : 'FAIL',
        endpoint: env.AWS_ENDPOINT_URL,
        table,
        tableStatus: described.Table?.TableStatus,
        indexStatus,
        count: items.length,
        uniqueIds: new Set(items.map((item) => item.id)).size,
        canonicalSha256: hash,
        timestamp: new Date().toISOString()
      },
      null,
      2
    )
  );

  process.exit(ok ? 0 : 2);
} catch (error) {
  console.log(
    JSON.stringify(
      { status: 'FAIL', reason: 'EXCEPCION', message: error?.message ?? String(error) },
      null,
      2
    )
  );
  process.exit(2);
}
