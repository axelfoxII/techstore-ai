import 'dotenv/config';
import { BatchWriteCommand, DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { env } from '../config/env.js';
import { demoProducts } from '../data/products.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';
import { toStoredProduct } from '../repositories/product.repository.js';
import { productSchema } from '../schemas/product.js';

const table = env.PRODUCTS_TABLE;
const CHUNK = 25;

async function main(): Promise<void> {
  if (demoProducts.length < 15 || demoProducts.length > 30) {
    throw new Error('El catálogo debe tener entre 15 y 30 productos.');
  }

  for (const product of demoProducts) {
    productSchema.parse(product);
  }

  const doc = DynamoDBDocumentClient.from(createDynamoDbClient(), {
    marshallOptions: { removeUndefinedValues: true }
  });

  const items = demoProducts.map(toStoredProduct);

  for (let index = 0; index < items.length; index += CHUNK) {
    const chunk = items.slice(index, index + CHUNK);

    await doc.send(
      new BatchWriteCommand({
        RequestItems: {
          [table]: chunk.map((item) => ({ PutRequest: { Item: item } }))
        }
      })
    );

    console.log(
      `[db:seed] Escritos ${Math.min(index + CHUNK, items.length)}/${items.length} productos.`
    );
  }

  let count = 0;
  let lastKey: Record<string, unknown> | undefined;

  do {
    const page = await doc.send(
      new ScanCommand({
        TableName: table,
        Select: 'COUNT',
        ...(lastKey ? { ExclusiveStartKey: lastKey } : {})
      })
    );

    count += page.Count ?? 0;
    lastKey = page.LastEvaluatedKey;
  } while (lastKey);

  console.log(`[db:seed] Catálogo cargado. Total en tabla: ${count}.`);
}

main().catch((error: unknown) => {
  console.error('[db:seed] Error:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
