import { readFileSync } from 'node:fs';
import { Agent as HttpsAgent } from 'node:https';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import { env } from '../config/env.js';

/**
 * Crea un cliente de DynamoDB apuntando al endpoint configurado.
 * En desarrollo se espera AWS Emulator en https://127.0.0.1:9297.
 *
 * La compatibilidad verificada hasta la fecha se limita a ListTablesCommand
 * (ver docs/ARCHITECTURE.md §3.11). No se asume compatibilidad completa.
 */
export function createDynamoDbClient(): DynamoDBClient {
  const ca = env.AWS_CA_PATH ? readFileSync(env.AWS_CA_PATH) : undefined;

  return new DynamoDBClient({
    region: env.AWS_REGION,
    ...(env.AWS_ENDPOINT_URL ? { endpoint: env.AWS_ENDPOINT_URL } : {}),
    ...(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
      ? {
          credentials: {
            accessKeyId: env.AWS_ACCESS_KEY_ID,
            secretAccessKey: env.AWS_SECRET_ACCESS_KEY
          }
        }
      : {}),
    ...(ca
      ? {
          requestHandler: new NodeHttpHandler({
            httpsAgent: new HttpsAgent({ ca })
          })
        }
      : {})
  });
}
