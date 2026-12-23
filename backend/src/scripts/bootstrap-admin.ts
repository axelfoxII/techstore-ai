import 'dotenv/config';
import { env } from '../config/env.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';
import { DynamoSessionRepository } from '../repositories/session.repository.js';
import { DynamoUserRepository } from '../repositories/user.repository.js';
import { AuthService } from '../services/auth.service.js';

/**
 * Crea el primer ADMIN de forma idempotente y segura frente a concurrencia.
 * La contraseña se lee del entorno y nunca se imprime.
 */
async function main(): Promise<void> {
  const email = env.ADMIN_BOOTSTRAP_EMAIL;
  const password = env.ADMIN_BOOTSTRAP_PASSWORD;
  const displayName = env.ADMIN_BOOTSTRAP_NAME ?? 'Administrador';

  if (!email || !password) {
    console.error(
      '[admin:bootstrap] Faltan ADMIN_BOOTSTRAP_EMAIL y/o ADMIN_BOOTSTRAP_PASSWORD.'
    );
    process.exitCode = 3;
    return;
  }

  const client = createDynamoDbClient();
  const authService = new AuthService({
    userRepository: new DynamoUserRepository(client),
    sessionRepository: new DynamoSessionRepository(client),
    ttlMinutes: env.SESSION_TTL_MINUTES
  });

  const result = await authService.bootstrap(email, password, displayName);

  if (result.created) {
    console.log('[admin:bootstrap] Administrador creado.');
  } else {
    console.log(
      '[admin:bootstrap] Ya existe al menos un ADMIN activo; no se realizaron cambios.'
    );
  }
}

main().catch((error: unknown) => {
  console.error(
    '[admin:bootstrap] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
