#!/usr/bin/env node
/**
 * Verificación desde disco de los respaldos de identidad (usuarios y sesiones).
 * No toca DynamoDB.
 */
import { join } from 'node:path';
import { IDENTITY_TABLES, verifyIdentityDir } from './identity-lib.mjs';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const dir = arg('dir');

if (!dir) {
  console.error('Falta --dir <directorio de identidad>');
  process.exit(3);
}

const results = [];
const errors = [];

for (const kind of Object.keys(IDENTITY_TABLES)) {
  try {
    const result = verifyIdentityDir(kind, join(dir, kind));
    results.push({
      kind,
      valid: result.valid,
      count: result.items.length,
      uniqueKeys: result.validation.uniqueKeys,
      canonicalSha256: result.hashes.canonicalSha256,
      errors: result.errors
    });

    if (!result.valid) {
      errors.push(...result.errors.map((error) => `${kind}: ${error}`));
    }
  } catch (error) {
    errors.push(`${kind}: ${error?.message ?? String(error)}`);
    results.push({ kind, valid: false, errors: [String(error)] });
  }
}

const valid = errors.length === 0;

console.log(
  JSON.stringify(
    {
      status: valid ? 'PASS' : 'FAIL',
      dir,
      tables: results,
      errors
    },
    null,
    2
  )
);

if (!valid) {
  process.exitCode = 1;
}
