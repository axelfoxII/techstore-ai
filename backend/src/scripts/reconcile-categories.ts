import 'dotenv/config';
import { createDynamoDbClient } from '../repositories/dynamodb.js';
import { DynamoCatalogCategoryRepository } from '../repositories/catalog-category.repository.js';
import { DynamoProductRepository } from '../repositories/product.repository.js';
import { CatalogCategoryService } from '../services/catalog-category.service.js';

async function main(): Promise<void> {
  if (!process.argv.slice(2).includes('--apply')) {
    console.log(
      '[db:reconcile-categories] Modo simulación. Este comando recalcula ' +
        'contadores y elimina asociaciones huérfanas; ejecútalo con --apply.'
    );
    return;
  }

  const client = createDynamoDbClient();
  const products = new DynamoProductRepository(client);
  const categories = new DynamoCatalogCategoryRepository(client);
  const service = new CatalogCategoryService(categories, products);
  const result = await service.reconcile();

  console.log('[db:reconcile-categories] Reconciliación completada');
  console.log(`  Categorías revisadas: ${result.categories}`);
  console.log(`  Asociaciones huérfanas eliminadas: ${result.removedOrphans}`);

  for (const [categoryId, count] of result.counts) {
    console.log(`  ${categoryId}: ${count} producto(s)`);
  }
}

main().catch((error: unknown) => {
  console.error(
    '[db:reconcile-categories] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
