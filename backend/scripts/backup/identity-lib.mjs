import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CreateTableCommand, waitUntilTableExists } from '@aws-sdk/client-dynamodb';
import { BatchWriteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import {
  canonical,
  createClient,
  createDoc,
  describeTable,
  listTables,
  parseSums,
  readEnv,
  readItemsFile,
  scanAll,
  sha256,
  tableMetadata
} from './lib.mjs';

export const IDENTITY_TABLES = {
  users: {
    kind: 'users',
    envKey: 'USERS_TABLE',
    defaultTable: 'TechStoreUsers',
    key: 'email',
    label: 'usuarios'
  },
  sessions: {
    kind: 'sessions',
    envKey: 'SESSIONS_TABLE',
    defaultTable: 'TechStoreSessions',
    key: 'sessionId',
    label: 'sesiones'
  }
};

const USER_ID_RE =
  /^usr-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_ID_RE = /^[A-Za-z0-9_-]{20,200}$/;
const HASH_RE = /^[a-f0-9]{64}$/i;

function isDate(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isUserItem(item) {
  return (
    item?.entity === 'user' ||
    (typeof item?.userId === 'string' && typeof item?.passwordHash === 'string')
  );
}

function isMappingItem(item) {
  return item?.entity === 'userIdMap' || item?.mappedEmail !== undefined;
}

function isGuardItem(item) {
  return item?.email === 'ADMIN_GUARD' || item?.entity === 'adminGuard';
}

function validateUser(item, label, errors) {
  const before = errors.length;

  if (typeof item.email !== 'string' || !EMAIL_RE.test(item.email)) {
    errors.push(`${label} email inválido`);
  } else if (item.email !== item.email.toLowerCase()) {
    errors.push(`${label} email no normalizado`);
  }

  if (typeof item.userId !== 'string' || !USER_ID_RE.test(item.userId)) {
    errors.push(`${label} userId inválido`);
  }
  if (typeof item.displayName !== 'string' || item.displayName.length < 2 || item.displayName.length > 80) {
    errors.push(`${label} displayName inválido`);
  }
  if (
    typeof item.passwordHash !== 'string' ||
    !item.passwordHash.startsWith('$argon2') ||
    item.passwordHash.length < 20
  ) {
    errors.push(`${label} passwordHash inválido (se exige Argon2)`);
  }
  if (item.role !== 'ADMIN' && item.role !== 'USER') {
    errors.push(`${label} role inválido`);
  }
  if (item.status !== 'ACTIVE' && item.status !== 'DISABLED') {
    errors.push(`${label} status inválido`);
  }
  if (!isDate(item.createdAt) || !isDate(item.updatedAt)) {
    errors.push(`${label} fechas inválidas`);
  }
  if (!Number.isInteger(item.version) || item.version < 0) {
    errors.push(`${label} version inválida`);
  }
  if (
    typeof item.createdBy !== 'string' ||
    !USER_ID_RE.test(item.createdBy) ||
    typeof item.updatedBy !== 'string' ||
    !USER_ID_RE.test(item.updatedBy)
  ) {
    errors.push(`${label} createdBy/updatedBy inválidos`);
  }
  if (item.lastLoginAt !== undefined && !isDate(item.lastLoginAt)) {
    errors.push(`${label} lastLoginAt inválido`);
  }
  if ('password' in item || 'plainPassword' in item) {
    errors.push(`${label} contiene contraseña en claro`);
  }

  return errors.length === before;
}

function validateMapping(item, label, errors) {
  const before = errors.length;

  if (typeof item.email !== 'string' || !item.email.startsWith('USERID#')) {
    errors.push(`${label} clave de mapeo inválida`);
  }
  if (typeof item.userId !== 'string' || !USER_ID_RE.test(item.userId)) {
    errors.push(`${label} userId de mapeo inválido`);
  }
  if (typeof item.mappedEmail !== 'string' || !EMAIL_RE.test(item.mappedEmail)) {
    errors.push(`${label} mappedEmail inválido`);
  }
  if (item.email !== `USERID#${item.userId}`) {
    errors.push(`${label} clave de mapeo no coincide con userId`);
  }

  return errors.length === before;
}

function validateGuard(item, label, errors) {
  const before = errors.length;

  if (item.email !== 'ADMIN_GUARD') {
    errors.push(`${label} guardián con clave inválida`);
  }
  if (!Number.isInteger(item.activeAdmins) || item.activeAdmins < 0) {
    errors.push(`${label} activeAdmins inválido`);
  }

  return errors.length === before;
}

function validateSession(item, label, errors) {
  const before = errors.length;

  if (item.entity !== 'session') {
    errors.push(`${label} entity inválida`);
  }
  if (typeof item.sessionId !== 'string' || !SESSION_ID_RE.test(item.sessionId)) {
    errors.push(`${label} sessionId inválido`);
  }
  if (typeof item.userId !== 'string' || !USER_ID_RE.test(item.userId)) {
    errors.push(`${label} userId inválido`);
  }
  if (typeof item.email !== 'string' || !EMAIL_RE.test(item.email)) {
    errors.push(`${label} email inválido`);
  }
  if (!isDate(item.createdAt)) {
    errors.push(`${label} createdAt inválido`);
  }
  if (!Number.isInteger(item.expiresAt) || item.expiresAt <= 0) {
    errors.push(`${label} expiresAt inválido (epoch en segundos)`);
  }
  if (item.revokedAt !== undefined && !isDate(item.revokedAt)) {
    errors.push(`${label} revokedAt inválido`);
  }
  if (item.lastSeenAt !== undefined && !isDate(item.lastSeenAt)) {
    errors.push(`${label} lastSeenAt inválido`);
  }
  for (const field of ['userAgentHash', 'ipHash']) {
    if (item[field] !== undefined && !HASH_RE.test(String(item[field]))) {
      errors.push(`${label} ${field} inválido`);
    }
  }
  if ('password' in item || 'passwordHash' in item || 'token' in item) {
    errors.push(`${label} contiene datos sensibles inesperados`);
  }

  return errors.length === before;
}

export function validateIdentityItems(kind, items) {
  const errors = [];
  const keys = items.map((item) =>
    String(kind === 'users' ? item.email : item.sessionId)
  );
  const unique = new Set(keys);
  let validItems = 0;

  for (const [index, item] of items.entries()) {
    const label = `item[${index}] key=${keys[index]}`;
    let valid = false;

    if (kind === 'users') {
      if (isGuardItem(item)) {
        valid = validateGuard(item, label, errors);
      } else if (isMappingItem(item)) {
        valid = validateMapping(item, label, errors);
      } else if (isUserItem(item)) {
        valid = validateUser(item, label, errors);
      } else {
        errors.push(`${label} tipo de ítem de usuario desconocido`);
      }
    } else {
      valid = validateSession(item, label, errors);
    }

    if (valid) {
      validItems += 1;
    }
  }

  if (unique.size !== keys.length) {
    errors.push('claves duplicadas');
  }

  if (kind === 'users') {
    const users = items.filter(isUserItem);
    const mappings = items.filter(isMappingItem);
    const guards = items.filter(isGuardItem);
    const activeAdmins = users.filter(
      (item) => item.role === 'ADMIN' && item.status === 'ACTIVE'
    ).length;

    if (guards.length > 1) {
      errors.push('más de un ítem ADMIN_GUARD');
    }

    if (users.length > 0) {
      if (guards.length !== 1) {
        errors.push('falta ADMIN_GUARD con usuarios presentes');
      } else if (guards[0].activeAdmins !== activeAdmins) {
        errors.push(
          `activeAdmins=${guards[0].activeAdmins} no coincide con usuarios activos=${activeAdmins}`
        );
      }

      if (mappings.length !== users.length) {
        errors.push(
          `mapeos userId=${mappings.length} no coinciden con usuarios=${users.length}`
        );
      }

      const userEmails = new Set(users.map((item) => item.email));
      const userIds = new Set(users.map((item) => item.userId));

      for (const mapping of mappings) {
        if (!userEmails.has(mapping.mappedEmail)) {
          errors.push(`mapeo ${mapping.email} apunta a email inexistente`);
        }
        if (!userIds.has(mapping.userId)) {
          errors.push(`mapeo ${mapping.email} apunta a userId inexistente`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    count: items.length,
    validItems,
    invalidItems: items.length - validItems,
    uniqueKeys: unique.size
  };
}

export function canonicalNdjsonKeyed(items, key) {
  const sorted = [...items].sort((a, b) =>
    String(a[key]) < String(b[key]) ? -1 : String(a[key]) > String(b[key]) ? 1 : 0
  );

  return sorted.map((item) => canonical(item)).join('\n') + '\n';
}

export function resolveIdentityTable(kind, env = readEnv()) {
  const definition = IDENTITY_TABLES[kind];

  if (!definition) {
    throw new Error(`Tipo de identidad desconocido: ${kind}`);
  }

  return {
    ...definition,
    table: env[definition.envKey] || definition.defaultTable
  };
}

export async function exportIdentity(kind, outDir, options = {}) {
  const env = readEnv();
  const definition = resolveIdentityTable(kind, env);
  const client = createClient(env);
  const doc = createDoc(client);

  const tables = await listTables(client);

  if (!tables.includes(definition.table)) {
    throw new Error(`La tabla ${definition.table} no existe`);
  }

  const described = await describeTable(client, definition.table);
  const items = await scanAll(doc, definition.table);
  const validation = validateIdentityItems(kind, items);

  if (!validation.valid) {
    throw new Error(
      `Validación de ${definition.label} falló: ${validation.errors.slice(0, 20).join('; ')}`
    );
  }

  const ndjson = canonicalNdjsonKeyed(items, definition.key);
  const itemsSha = sha256(ndjson);
  const createdAt = new Date().toISOString();
  const metadata = tableMetadata(described, definition.table);
  const metadataRaw = JSON.stringify(metadata, null, 2) + '\n';
  const metadataSha = sha256(metadataRaw);

  mkdirSync(outDir, { recursive: true });

  const itemsPath = join(outDir, 'items.ndjson');
  const metadataPath = join(outDir, 'table-metadata.json');
  writeFileSync(itemsPath, ndjson, 'utf8');
  writeFileSync(metadataPath, metadataRaw, 'utf8');

  const backupId = `tsai-identity-${kind}-${createdAt.replace(/[:.]/g, '-')}`;
  const manifest = {
    schemaVersion: 2,
    backupId,
    createdAt,
    type: 'identity',
    identityKind: kind,
    trigger: options.trigger ?? 'manual',
    source: {
      engine: 'DynamoDB Local',
      endpoint: env.AWS_ENDPOINT_URL,
      region: env.AWS_REGION || 'us-east-1',
      table: definition.table,
      tablesVisible: tables
    },
    table: {
      key: definition.key,
      keySchema: metadata.keySchema,
      billingMode: metadata.billingMode
    },
    counts: {
      count: items.length,
      uniqueKeys: validation.uniqueKeys
    },
    hashes: {
      canonicalSha256: itemsSha,
      itemsSha256: itemsSha,
      metadataSha256: metadataSha
    },
    validation: {
      status: 'verified',
      validItems: validation.validItems,
      invalidItems: validation.invalidItems,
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
        bytes: Buffer.byteLength(metadataRaw, 'utf8'),
        sha256: metadataSha
      }
    ],
    retention: { class: options.backupClass ?? 'daily' },
    operator: options.operator ?? 'unknown',
    host: process.env.COMPUTERNAME || 'unknown',
    tool: { name: 'identity-backup', version: options.toolVersion ?? '1.0.0' }
  };

  const manifestPath = join(outDir, 'manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  const manifestSha = sha256(readFileSync(manifestPath));

  writeFileSync(
    join(outDir, 'SHA256SUMS.txt'),
    [
      `${itemsSha}  items.ndjson`,
      `${metadataSha}  table-metadata.json`,
      `${manifestSha}  manifest.json`
    ].join('\n') + '\n',
    'utf8'
  );

  const reread = readFileSync(itemsPath, 'utf8');
  const rereadHash = sha256(reread);
  const rereadCount = reread.split('\n').filter((line) => line.length > 0).length;

  if (rereadHash !== itemsSha || rereadCount !== items.length) {
    throw new Error('Relectura del respaldo de identidad inconsistente');
  }

  return {
    status: 'PASS',
    kind,
    table: definition.table,
    outDir,
    backupId,
    createdAt,
    count: items.length,
    uniqueKeys: validation.uniqueKeys,
    canonicalSha256: itemsSha,
    metadataSha256: metadataSha,
    manifestSha256: manifestSha,
    rereadHash,
    validation
  };
}

export function verifyIdentityDir(kind, dir) {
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
  if (manifest.type !== 'identity') {
    errors.push(`type=${manifest.type} (esperado identity)`);
  }
  if (manifest.identityKind !== kind) {
    errors.push(`identityKind=${manifest.identityKind} (esperado ${kind})`);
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

  const key = IDENTITY_TABLES[kind].key;
  const canonicalNdjson = canonicalNdjsonKeyed(items, key);
  const canonicalSha = sha256(canonicalNdjson);

  if (canonicalNdjson !== raw) {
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

  const validation = validateIdentityItems(kind, items);

  if (!validation.valid) {
    errors.push(...validation.errors.slice(0, 20));
  }
  if (manifest.counts?.count !== items.length) {
    errors.push('counts.count no coincide');
  }
  if (manifest.counts?.uniqueKeys !== validation.uniqueKeys) {
    errors.push('counts.uniqueKeys no coincide');
  }
  if (manifest.validation?.status !== 'verified') {
    errors.push(`validation.status=${manifest.validation?.status}`);
  }

  const expectedKeys =
    manifest.table?.keySchema?.map((entry) => entry.AttributeName) ?? [];
  const actualKeys =
    metadata.keySchema?.map((entry) => entry.AttributeName) ?? [];

  if (JSON.stringify(expectedKeys) !== JSON.stringify(actualKeys)) {
    errors.push('keySchema del manifiesto no coincide con los metadatos');
  }

  return {
    valid: errors.length === 0,
    errors,
    dir,
    kind,
    manifest,
    items,
    metadata,
    hashes: {
      itemsSha256: itemsSha,
      metadataSha256: metadataSha,
      manifestSha256: manifestSha,
      canonicalSha256: canonicalSha,
      canonicalMatchesFile: canonicalNdjson === raw
    },
    validation
  };
}

export async function restoreIdentity(kind, dir, targetTable, expectedHash) {
  const verified = verifyIdentityDir(kind, dir);

  if (!verified.valid) {
    throw new Error(`Respaldo inválido: ${verified.errors.slice(0, 10).join('; ')}`);
  }

  const definition = IDENTITY_TABLES[kind];

  if (targetTable === verified.manifest.source.table) {
    throw new Error('La tabla destino no puede ser la tabla origen');
  }
  if (!/(Restore|Test)$/i.test(targetTable)) {
    throw new Error('La tabla destino debe terminar en Restore o Test');
  }

  const env = readEnv();
  const client = createClient(env);
  const doc = createDoc(client);
  const tables = await listTables(client);

  if (tables.includes(targetTable)) {
    throw new Error(`La tabla destino ${targetTable} ya existe`);
  }

  await client.send(
    new CreateTableCommand({
      TableName: targetTable,
      AttributeDefinitions: [
        { AttributeName: definition.key, AttributeType: 'S' }
      ],
      KeySchema: [{ AttributeName: definition.key, KeyType: 'HASH' }],
      BillingMode: 'PAY_PER_REQUEST'
    })
  );

  await waitUntilTableExists(
    { client, maxWaitTime: 60, minDelay: 1, maxDelay: 3 },
    { TableName: targetTable }
  );

  const items = verified.items;

  for (let index = 0; index < items.length; index += 25) {
    const chunk = items.slice(index, index + 25);
    let pending = chunk.map((item) => ({ PutRequest: { Item: item } }));

    for (let attempt = 0; attempt < 5 && pending.length > 0; attempt += 1) {
      const result = await doc.send(
        new BatchWriteCommand({ RequestItems: { [targetTable]: pending } })
      );
      pending = result.UnprocessedItems?.[targetTable] ?? [];
    }

    if (pending.length > 0) {
      throw new Error('BatchWrite dejó elementos sin procesar');
    }
  }

  const restored = await scanAll(doc, targetTable);
  const canonicalRestored = canonicalNdjsonKeyed(restored, definition.key);
  const restoredSha = sha256(canonicalRestored);
  const expected = expectedHash ?? verified.hashes.canonicalSha256;

  if (restoredSha !== expected) {
    throw new Error(
      `Hash restaurado ${restoredSha} no coincide con esperado ${expected}`
    );
  }

  return {
    status: 'PASS',
    kind,
    sourceDir: dir,
    targetTable,
    count: restored.length,
    canonicalSha256: restoredSha,
    expectedHash: expected
  };
}

export function identityRoot(identityDir) {
  return join(identityDir);
}
