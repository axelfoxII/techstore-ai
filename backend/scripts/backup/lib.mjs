import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Agent as HttpsAgent } from 'node:https';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DescribeTableCommand,
  DynamoDBClient,
  ListTablesCommand
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  ScanCommand
} from '@aws-sdk/lib-dynamodb';
import { NodeHttpHandler } from '@smithy/node-http-handler';

const HERE = dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = resolve(HERE, '..', '..');
export const ENV_PATH = join(BACKEND_ROOT, '.env');

export const REQUIRED_FIELDS = [
  'id',
  'name',
  'description',
  'brand',
  'category',
  'price',
  'currency',
  'stock',
  'keywords',
  'specs',
  'searchText'
];

export const CATEGORIES = ['laptop', 'monitor', 'peripheral', 'component'];
export const INDEX_NAME = 'category-price-index';

export function readEnv() {
  const map = {};
  for (const line of readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) {
      map[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  }

  // Las variables del proceso tienen prioridad para permitir tablas de prueba.
  for (const [key, value] of Object.entries(process.env)) {
    if (/^[A-Z0-9_]+$/.test(key) && value !== undefined) {
      map[key] = value;
    }
  }

  return map;
}

export function createClient(env = readEnv()) {
  const ca = env.AWS_CA_PATH ? readFileSync(env.AWS_CA_PATH) : undefined;

  return new DynamoDBClient({
    region: env.AWS_REGION || 'us-east-1',
    endpoint: env.AWS_ENDPOINT_URL,
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY
    },
    ...(ca
      ? {
          requestHandler: new NodeHttpHandler({
            httpsAgent: new HttpsAgent({ ca })
          })
        }
      : {})
  });
}

export function createDoc(client) {
  return DynamoDBDocumentClient.from(client, {
    marshallOptions: { removeUndefinedValues: true }
  });
}

export function canonical(value) {
  if (Array.isArray(value)) {
    return '[' + value.map((entry) => canonical(entry)).join(',') + ']';
  }

  if (value !== null && typeof value === 'object') {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonical(value[key]))
        .join(',') +
      '}'
    );
  }

  return JSON.stringify(value);
}

export function canonicalNdjson(items) {
  const sorted = [...items].sort((a, b) =>
    String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0
  );

  return sorted.map((item) => canonical(item)).join('\n') + '\n';
}

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

export async function scanAll(doc, table) {
  const items = [];
  let lastKey;

  do {
    const page = await doc.send(
      new ScanCommand({
        TableName: table,
        ...(lastKey ? { ExclusiveStartKey: lastKey } : {})
      })
    );

    items.push(...(page.Items ?? []));
    lastKey = page.LastEvaluatedKey;
  } while (lastKey);

  return items;
}

export function expectedSearchText(product) {
  return [
    product.name,
    product.brand,
    product.category,
    ...(Array.isArray(product.keywords) ? product.keywords : [])
  ]
    .join(' ')
    .toLowerCase();
}

export function validateItems(items) {
  const errors = [];
  const ids = items.map((item) => String(item.id));
  const unique = new Set(ids);
  let validItems = 0;

  for (const [index, item] of items.entries()) {
    const label = `item[${index}] id=${item?.id ?? '?'}`;
    const errorsBefore = errors.length;

    for (const field of REQUIRED_FIELDS) {
      if (!(field in item)) {
        errors.push(`${label} falta ${field}`);
      }
    }

    if (typeof item.id !== 'string' || !/^[a-z]{3}-\d{3}$/.test(item.id)) {
      errors.push(`${label} id inválido`);
    }
    if (typeof item.name !== 'string' || item.name.length === 0) {
      errors.push(`${label} name inválido`);
    }
    if (typeof item.brand !== 'string' || item.brand.length === 0) {
      errors.push(`${label} brand inválido`);
    }
    if (!CATEGORIES.includes(item.category)) {
      errors.push(`${label} category inválida`);
    }
    if (typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0) {
      errors.push(`${label} price inválido`);
    }
    if (item.currency !== 'USD') {
      errors.push(`${label} currency inválida`);
    }
    if (!Number.isInteger(item.stock) || item.stock < 0) {
      errors.push(`${label} stock inválido`);
    }
    if (!Array.isArray(item.keywords) || item.keywords.length === 0) {
      errors.push(`${label} keywords inválidas`);
    }
    if (!item.specs || typeof item.specs !== 'object' || Array.isArray(item.specs)) {
      errors.push(`${label} specs inválidas`);
    }
    if (
      typeof item.searchText !== 'string' ||
      item.searchText !== expectedSearchText(item)
    ) {
      errors.push(`${label} searchText no coincide`);
    }

    if (errors.length === errorsBefore) {
      validItems += 1;
    }
  }

  if (unique.size !== ids.length) {
    errors.push('ids duplicados');
  }

  return {
    valid: errors.length === 0,
    errors,
    count: items.length,
    validItems,
    invalidItems: items.length - validItems,
    uniqueIds: unique.size
  };
}

export function summarize(items) {
  const categories = {};
  for (const item of items) {
    categories[item.category] = (categories[item.category] ?? 0) + 1;
  }

  const prices = items.map((item) => Number(item.price));
  const stocks = items.map((item) => Number(item.stock ?? 0));

  return {
    count: items.length,
    uniqueIds: new Set(items.map((item) => String(item.id))).size,
    categories,
    outOfStock: items
      .filter((item) => Number(item.stock) === 0)
      .map((item) => String(item.id))
      .sort(),
    totalStock: stocks.reduce((sum, value) => sum + value, 0),
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null
  };
}

export function readItemsFile(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  if (raw.length === 0) {
    return { items: [], raw };
  }

  // Un NDJSON canónico de una tabla vacía contiene solo el salto final.
  const lines = raw.split('\n').filter((line) => line.length > 0);
  return { items: lines.map((line) => JSON.parse(line)), raw };
}

export async function describeTable(client, table) {
  return client.send(new DescribeTableCommand({ TableName: table }));
}

export async function listTables(client) {
  const result = await client.send(new ListTablesCommand({}));
  return result.TableNames ?? [];
}

export function tableMetadata(described, table) {
  const source = described.Table ?? {};

  return {
    table,
    tableArn: source.TableArn,
    tableId: source.TableId,
    tableStatus: source.TableStatus,
    createdAt: source.CreationDateTime
      ? new Date(source.CreationDateTime).toISOString()
      : null,
    keySchema: source.KeySchema,
    attributeDefinitions: source.AttributeDefinitions,
    billingMode: source.BillingModeSummary?.BillingMode ?? 'PROVISIONED',
    provisionedThroughput: source.ProvisionedThroughput,
    itemCount: source.ItemCount,
    tableSizeBytes: source.TableSizeBytes,
    globalSecondaryIndexes: (source.GlobalSecondaryIndexes ?? []).map((index) => ({
      indexName: index.IndexName,
      indexStatus: index.IndexStatus,
      keySchema: index.KeySchema,
      projection: index.Projection,
      itemCount: index.ItemCount,
      indexSizeBytes: index.IndexSizeBytes
    }))
  };
}

export function parseSums(text) {
  const map = new Map();

  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (match) {
      map.set(match[2].trim(), match[1].toLowerCase());
    }
  }

  return map;
}

/**
 * Verifica desde disco un respaldo lógico: hashes, manifiesto v2 y esquema.
 * No toca DynamoDB.
 */
export function verifyBackupDir(dir) {
  const errors = [];
  const manifestPath = join(dir, 'manifest.json');
  const itemsPath = join(dir, 'items.ndjson');
  const metadataPath = join(dir, 'table-metadata.json');
  const sumsPath = join(dir, 'SHA256SUMS.txt');

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const { items, raw } = readItemsFile(itemsPath);
  const metadataRaw = readFileSync(metadataPath, 'utf8');
  const metadata = JSON.parse(metadataRaw);
  const sums = parseSums(readFileSync(sumsPath, 'utf8'));

  if (manifest.schemaVersion !== 2) {
    errors.push(`schemaVersion=${manifest.schemaVersion} (esperado 2)`);
  }
  if (manifest.type !== 'logical') {
    errors.push(`type=${manifest.type} (esperado logical)`);
  }
  if (!manifest.backupId) {
    errors.push('backupId ausente');
  }
  if (!manifest.createdAt || Number.isNaN(Date.parse(manifest.createdAt))) {
    errors.push('createdAt inválido');
  }

  const itemsSha = sha256(raw);
  const metadataSha = sha256(metadataRaw);
  const manifestSha = sha256(readFileSync(manifestPath));

  if (sums.get('items.ndjson') !== itemsSha) {
    errors.push('SHA256SUMS items.ndjson no coincide');
  }
  if (sums.get('table-metadata.json') !== metadataSha) {
    errors.push('SHA256SUMS table-metadata.json no coincide');
  }
  if (sums.get('manifest.json') !== manifestSha) {
    errors.push('SHA256SUMS manifest.json no coincide');
  }

  const canonical = canonicalNdjson(items);
  const canonicalSha = sha256(canonical);

  if (canonical !== raw) {
    errors.push('NDJSON no está en forma canónica');
  }
  if (manifest.hashes?.canonicalSha256 !== canonicalSha) {
    errors.push('hash canónico del manifiesto no coincide');
  }
  if (manifest.hashes?.itemsSha256 !== itemsSha) {
    errors.push('hash items del manifiesto no coincide');
  }
  if (manifest.hashes?.metadataSha256 !== metadataSha) {
    errors.push('hash metadata del manifiesto no coincide');
  }

  const fileEntries = manifest.files ?? [];
  for (const entry of fileEntries) {
    const actual =
      entry.name === 'items.ndjson' ? itemsSha : entry.name === 'table-metadata.json' ? metadataSha : null;
    if (actual === null) {
      errors.push(`archivo no reconocido en manifiesto: ${entry.name}`);
    } else if (actual !== entry.sha256) {
      errors.push(`hash de ${entry.name} en manifiesto no coincide`);
    }
  }

  const validation = validateItems(items);

  if (!validation.valid) {
    errors.push(...validation.errors.slice(0, 20));
  }
  if (manifest.counts?.count !== items.length) {
    errors.push('counts.count no coincide');
  }
  if (manifest.counts?.uniqueIds !== validation.uniqueIds) {
    errors.push('counts.uniqueIds no coincide');
  }
  if (manifest.validation?.status !== 'verified') {
    errors.push(`validation.status=${manifest.validation?.status}`);
  }

  const expectedKeys = manifest.table?.keySchema?.map((entry) => entry.AttributeName) ?? [];
  const actualKeys = metadata.keySchema?.map((entry) => entry.AttributeName) ?? [];
  if (JSON.stringify(expectedKeys) !== JSON.stringify(actualKeys)) {
    errors.push('keySchema del manifiesto no coincide con los metadatos');
  }

  const gsiNames = (metadata.globalSecondaryIndexes ?? []).map((index) => index.indexName);
  for (const name of manifest.table?.gsi ?? []) {
    if (!gsiNames.includes(name)) {
      errors.push(`GSI ${name} ausente en metadatos`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    dir,
    manifest,
    items,
    metadata,
    hashes: {
      itemsSha256: itemsSha,
      metadataSha256: metadataSha,
      manifestSha256: manifestSha,
      canonicalSha256: canonicalSha,
      canonicalMatchesFile: canonical === raw
    },
    validation
  };
}

