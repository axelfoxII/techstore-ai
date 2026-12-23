#!/usr/bin/env node
import { verifyBackupDir } from './lib.mjs';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const dir = arg('dir');

if (!dir) {
  console.error('Falta --dir <directorio de respaldo>');
  process.exit(3);
}

try {
  const result = verifyBackupDir(dir);

  console.log(
    JSON.stringify(
      {
        status: result.valid ? 'PASS' : 'FAIL',
        dir: result.dir,
        backupId: result.manifest?.backupId,
        createdAt: result.manifest?.createdAt,
        count: result.items.length,
        uniqueIds: result.validation.uniqueIds,
        canonicalSha256: result.hashes.canonicalSha256,
        itemsSha256: result.hashes.itemsSha256,
        metadataSha256: result.hashes.metadataSha256,
        manifestSha256: result.hashes.manifestSha256,
        canonicalMatchesFile: result.hashes.canonicalMatchesFile,
        validation: result.validation,
        errors: result.errors
      },
      null,
      2
    )
  );

  process.exit(result.valid ? 0 : 2);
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
