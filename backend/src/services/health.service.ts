import { DescribeTableCommand } from '@aws-sdk/client-dynamodb';
import type { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';

export interface DependencyStatus {
  status: 'up' | 'down';
  detail?: string;
}

export interface HealthReport {
  status: 'ready' | 'not_ready';
  checks: {
    dynamodb: DependencyStatus & { table: string };
  };
}

export type HealthCheck = () => Promise<HealthReport>;

export function createDynamoHealthCheck(
  client: DynamoDBClient,
  table: string = env.PRODUCTS_TABLE
): HealthCheck {
  return async () => {
    try {
      const result = await client.send(
        new DescribeTableCommand({ TableName: table })
      );

      const tableStatus = result.Table?.TableStatus;
      const ready = tableStatus === 'ACTIVE';

      return {
        status: ready ? 'ready' : 'not_ready',
        checks: {
          dynamodb: {
            status: ready ? 'up' : 'down',
            table,
            ...(ready ? {} : { detail: `table_status_${tableStatus ?? 'unknown'}` })
          }
        }
      };
    } catch (error) {
      const name = error instanceof Error ? error.name : 'UnknownError';

      return {
        status: 'not_ready',
        checks: {
          dynamodb: {
            status: 'down',
            table,
            detail:
              name === 'ResourceNotFoundException'
                ? 'table_not_found'
                : 'dynamodb_unreachable'
          }
        }
      };
    }
  };
}
