#!/usr/bin/env node
/**
 * Exportación lógica de TechStoreUsers y TechStoreSessions.
 * Solo lectura de DynamoDB. Los archivos se cifran después con age.
 */
import { join } from 'node:path';
import { exportIdentity, IDENTITY_TABLES } from './identity-lib.mjs';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const outDir = arg('out');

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
  const identityDir = join(outDir, 'identity');
  const tables = [];

  for (const kind of Object.keys(IDENTITY_TABLES)) {
    tables.push(
      await exportIdentity(kind, join(identityDir, kind), {
        backupClass: arg('class', 'daily'),
        trigger: arg('trigger', 'manual'),
        operator: arg('operator', 'unknown'),
        toolVersion: arg('tool-version', '1.0.0')
      })
    );
  }

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        identityDir,
        createdAt: new Date().toISOString(),
        tables
      },
      null,
      2
    )
  );
} catch (error) {
  fail('EXCEPCION', { message: error?.message ?? String(error) });
}
