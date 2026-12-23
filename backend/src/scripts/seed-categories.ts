import 'dotenv/config';
import { env } from '../config/env.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';
import {
  DynamoCatalogCategoryRepository
} from '../repositories/catalog-category.repository.js';
import { DynamoProductRepository } from '../repositories/product.repository.js';
import { CatalogCategoryService } from '../services/catalog-category.service.js';
import {
  normalizeCategoryName,
  TECHNICAL_CATEGORY_SEED,
  UNCATEGORIZED_CATEGORY_ID
} from '../schemas/catalog-category.js';
import type { Category, Product } from '../schemas/product.js';

interface Plan {
  products: Product[];
  unassigned: Map<Category, Product[]>;
  categoriesToCreate: string[];
  reservedMissing: boolean;
}

function parseApply(argv: string[]): boolean {
  return argv.includes('--apply');
}

async function listAllProducts(
  repository: DynamoProductRepository
): Promise<Product[]> {
  const products: Product[] = [];
  let cursor: string | undefined;

  do {
    const page = await repository.list(
      {
        limit: 100,
        ...(cursor ? { cursor } : {})
      },
      { scope: 'admin', includeDeleted: true }
    );

    products.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor !== undefined);

  return products;
}

async function buildPlan(
  products: DynamoProductRepository,
  categories: DynamoCatalogCategoryRepository
): Promise<Plan> {
  const allProducts = await listAllProducts(products);
  const reserved = await categories.getCategory(UNCATEGORIZED_CATEGORY_ID);
  const categoriesToCreate: string[] = [];

  for (const seed of TECHNICAL_CATEGORY_SEED) {
    const existing = await categories.findByName(
      normalizeCategoryName(seed.name)
    );

    if (!existing) {
      categoriesToCreate.push(seed.name);
    }
  }

  const unassigned = new Map<Category, Product[]>();

  for (const product of allProducts) {
    const association = await categories.getAssociationByProduct(product.id);

    if (association) {
      continue;
    }

    const bucket = unassigned.get(product.category) ?? [];
    bucket.push(product);
    unassigned.set(product.category, bucket);
  }

  return {
    products: allProducts,
    unassigned,
    categoriesToCreate,
    reservedMissing: reserved === null
  };
}

function printPlan(plan: Plan): void {
  console.log('[db:seed-categories] Plan de inicialización');
  console.log(`  Tabla de categorías: ${env.CATALOG_CATEGORIES_TABLE}`);
  console.log(
    `  «Sin categoría»: ${plan.reservedMissing ? 'se creará' : 'ya existe'}`
  );
  console.log(
    `  Categorías por tipo a crear: ${
      plan.categoriesToCreate.length === 0
        ? 'ninguna'
        : plan.categoriesToCreate.join(', ')
    }`
  );

  for (const seed of TECHNICAL_CATEGORY_SEED) {
    const pending = plan.unassigned.get(seed.technical) ?? [];
    console.log(
      `  ${seed.name} (${seed.technical}): ${pending.length} producto(s) sin asociación`
    );
  }

  console.log(`  Productos existentes: ${plan.products.length}`);
}

async function main(): Promise<void> {
  const apply = parseApply(process.argv.slice(2));
  const client = createDynamoDbClient();
  const products = new DynamoProductRepository(client);
  const categories = new DynamoCatalogCategoryRepository(client);
  const service = new CatalogCategoryService(categories, products);

  const plan = await buildPlan(products, categories);
  printPlan(plan);

  if (!apply) {
    console.log(
      '[db:seed-categories] Modo simulación. No se escribió nada. ' +
        'Ejecuta con --apply para crear categorías y asociaciones.'
    );
    return;
  }

  await service.ensureReserved();

  const seeded = await service.seedTechnicalCategories();
  const targets = new Map<Category, string>();

  for (const seed of TECHNICAL_CATEGORY_SEED) {
    const id = seeded.categories.get(seed.technical);

    if (id === undefined) {
      throw new Error(`No se pudo resolver la categoría ${seed.name}.`);
    }

    targets.set(seed.technical, id);
  }

  let assigned = 0;
  const failures: { productId: string; error: string }[] = [];

  for (const [technical, pending] of plan.unassigned) {
    const target = targets.get(technical);

    if (target === undefined) {
      continue;
    }

    for (const product of pending) {
      try {
        await service.assignProduct(product.id, target);
        assigned += 1;
      } catch (error) {
        failures.push({
          productId: product.id,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }
  }

  console.log('[db:seed-categories] Inicialización completada');
  console.log(`  Categorías creadas: ${seeded.created.length}`);
  console.log(`  Productos asociados: ${assigned}`);
  console.log(`  Fallos: ${failures.length}`);

  for (const failure of failures) {
    console.error(`  - ${failure.productId}: ${failure.error}`);
  }

  if (failures.length > 0) {
    console.error(
      '[db:seed-categories] Algunas asociaciones fallaron. El proceso es ' +
        'idempotente: vuelve a ejecutarlo con --apply tras revisar el error.'
    );
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    '[db:seed-categories] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
