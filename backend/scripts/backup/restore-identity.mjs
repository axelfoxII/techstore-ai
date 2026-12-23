#!/usr/bin/env node
/**
 * Restauración lógica de usuarios y sesiones a tablas AISLADAS.
 * Se niega a operar si la tabla destino ya existe.
 */
import { join } from 'node:path';
import { IDENTITY_TABLES, restoreIdentity } from './identity-lib.mjs';

function arg(name, fallback = undefined) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

const dir = arg('dir');
const usersTable = arg('users-table');
const sessionsTable = arg('sessions-table');

if (!dir || !usersTable || !sessionsTable) {
  console.error(
    'Uso: restore-identity.mjs --dir <identity> --users-table <TechStoreUsersRestore> --sessions-table <TechStoreSessionsRestore>'
  );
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
  const results = [];

  for (const [kind, targetTable, hashArg] of [
    ['users', usersTable, 'expect-users-hash'],
    ['sessions', sessionsTable, 'expect-sessions-hash']
  ]) {
    results.push(
      await restoreIdentity(kind, join(dir, kind), targetTable, arg(hashArg))
    );
  }

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        dir,
        restoredAt: new Date().toISOString(),
        tables: results,
        knownKinds: Object.keys(IDENTITY_TABLES)
      },
      null,
      2
    )
  );
} catch (error) {
  fail('EXCEPCION', { message: error?.message ?? String(error) });
}
