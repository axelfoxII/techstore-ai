#!/usr/bin/env node
/**
 * Exportación lógica canónica de TechStoreProducts.
 * No escribe en DynamoDB: solo DescribeTable + Scan.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  canonicalNdjson,
  createClient,
  createDoc,
  describeTable,
  listTables,
  readEnv,
  scanAll,
  sha256,
  summarize,
  tableMetadata,
  validateItems
} from './lib.mjs';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const outDir = arg('out');
const backupClass = arg('class', 'daily');
const trigger = arg('trigger', 'manual');
const operator = arg('operator', 'Alex Salvatierra');
const toolVersion = arg('tool-version', '1.0.0');

if (!outDir) {
  console.error('Falta --out <directorio>');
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

try {
  const env = readEnv();
  const table = env.PRODUCTS_TABLE || 'TechStoreProducts';
  const client = createClient(env);
  const doc = createDoc(client);

  const tables = await listTables(client);
  const described = await describeTable(client, table);
  const items = await scanAll(doc, table);
  const validation = validateItems(items);

  if (!validation.valid) {
    fail('VALIDACION_ESQUEMA', { errors: validation.errors });
  }

  const ndjson = canonicalNdjson(items);
  const itemsSha = sha256(ndjson);
  const createdAt = new Date().toISOString();
  const host = process.env.COMPUTERNAME || 'unknown';
  const metadata = tableMetadata(described, table);
  const summary = summarize(items);

  mkdirSync(outDir, { recursive: true });

  const itemsPath = join(outDir, 'items.ndjson');
  const metadataPath = join(outDir, 'table-metadata.json');

  writeFileSync(itemsPath, ndjson, 'utf8');
  writeFileSync(
    metadataPath,
    JSON.stringify(metadata, null, 2) + '\n',
    'utf8'
  );

  const metadataSha = sha256(readFileSync(metadataPath));
  const backupId = `tsai-logical-${createdAt.replace(/[:.]/g, '-')}`;
  const retentionClass =
    backupClass === 'weekly' || backupClass === 'monthly' ? backupClass : 'daily';

  const manifest = {
    schemaVersion: 2,
    backupId,
    createdAt,
    type: 'logical',
    trigger,
    source: {
      engine: 'DynamoDB Local',
      endpoint: env.AWS_ENDPOINT_URL,
      region: env.AWS_REGION || 'us-east-1',
      table,
      tablesVisible: tables
    },
    table: {
      keySchema: metadata.keySchema,
      gsi: metadata.globalSecondaryIndexes.map((index) => index.indexName),
      billingMode: metadata.billingMode
    },
    counts: summary,
    hashes: {
      canonicalSha256: itemsSha,
      itemsSha256: itemsSha,
      metadataSha256: metadataSha
    },
    validation: {
      status: validation.valid ? 'verified' : 'failed',
      schemaValid: validation.validItems,
      schemaInvalid: validation.invalidItems,
      searchTextMismatches: validation.errors.filter((error) =>
        error.includes('searchText')
      ).length,
      uniqueIds: validation.uniqueIds,
      errors: validation.errors
    },
    files: [
      {
        name: 'items.ndjson',
        bytes: Buffer.byteLength(ndjson, 'utf8'),
        sha256: itemsSha
      },
      {
        name: 'table-metadata.json',
        bytes: readFileSync(metadataPath).length,
        sha256: metadataSha
      }
    ],
    encryption: { encrypted: false, algorithm: 'age-x25519' },
    retention: { class: retentionClass },
    operator,
    host,
    tool: { name: 'backup-techstore', version: toolVersion },
    notes: ''
  };

  const manifestPath = join(outDir, 'manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  const manifestSha = sha256(readFileSync(manifestPath));

  const sums = [
    `${itemsSha}  items.ndjson`,
    `${metadataSha}  table-metadata.json`,
    `${manifestSha}  manifest.json`
  ].join('\n') + '\n';
  writeFileSync(join(outDir, 'SHA256SUMS.txt'), sums, 'utf8');

  // Relectura independiente desde disco.
  const reread = readFileSync(itemsPath, 'utf8');
  const rereadHash = sha256(reread);
  const rereadItems = reread
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line));

  if (rereadHash !== itemsSha || rereadItems.length !== items.length) {
    fail('RELECTURA_INCONSISTENTE', {
      itemsSha,
      rereadHash,
      expected: items.length,
      actual: rereadItems.length
    });
  }

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        backupId,
        outDir,
        createdAt,
        table,
        endpoint: env.AWS_ENDPOINT_URL,
        count: items.length,
        uniqueIds: new Set(items.map((item) => item.id)).size,
        canonicalSha256: itemsSha,
        metadataSha256: metadataSha,
        manifestSha256: sha256(readFileSync(manifestPath)),
        rereadHash,
        summary,
        gsi: metadata.globalSecondaryIndexes.map((index) => ({
          name: index.indexName,
          status: index.indexStatus
        })),
        validation
      },
      null,
      2
    )
  );
} catch (error) {
  fail('EXCEPCION', { message: error?.message ?? String(error) });
}
