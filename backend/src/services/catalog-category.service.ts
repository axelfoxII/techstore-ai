import { randomUUID } from 'node:crypto';
import { AppError } from '../errors.js';
import {
  CatalogCategoryConflictError,
  CatalogInvalidCursorError,
  type CatalogCategoryRepository
} from '../repositories/catalog-category.repository.js';
import type { ProductRepository } from '../repositories/product.repository.js';
import {
  normalizeCategoryName,
  sanitizeCategoryName,
  TECHNICAL_CATEGORY_SEED,
  toCatalogCategoryView,
  UNCATEGORIZED_CATEGORY_ID,
  UNCATEGORIZED_CATEGORY_NAME,
  type CatalogCategoryCreateInput,
  type CatalogCategoryListQuery,
  type CatalogCategoryPage,
  type CatalogCategoryProductsQuery,
  type CatalogCategoryRecord,
  type CatalogCategoryUpdateInput,
  type CatalogCategoryView,
  type CatalogProductAssignmentView
} from '../schemas/catalog-category.js';
import {
  toAdminProductView,
  type AdminProductView,
  type Category,
  type Product
} from '../schemas/product.js';

export interface CatalogCategoryProductPage {
  items: AdminProductView[];
  count: number;
  nextCursor?: string;
}

export interface CatalogCategoryAssignments {
  items: CatalogProductAssignmentView[];
}

export interface CatalogCategorySeedResult {
  categories: Map<Category, string>;
  created: string[];
}

export interface CatalogReconcileResult {
  categories: number;
  removedOrphans: number;
  counts: Map<string, number>;
}

/**
 * Categorías comerciales.
 *
 * Invariantes:
 * - La categoría técnica del producto (`laptop|monitor|peripheral|component`)
 *   nunca se modifica; la asociación comercial vive en otra tabla.
 * - «Sin categoría» es un registro reservado, permanente y no editable.
 * - Los contadores se mantienen en la misma transacción que la asociación.
 * - La paginación es de DynamoDB (`LastEvaluatedKey`), no en memoria.
 */
export class CatalogCategoryService {
  constructor(
    private readonly repository: CatalogCategoryRepository,
    private readonly products: ProductRepository,
    private readonly now: () => Date = () => new Date(),
    private readonly generateId: () => string = () => `cat-${randomUUID()}`
  ) {}

  async ensureReserved(): Promise<CatalogCategoryView> {
    return toCatalogCategoryView(await this.repository.ensureReserved());
  }

  async list(query: CatalogCategoryListQuery): Promise<CatalogCategoryPage> {
    try {
      return await this.repository.listCategories(query.limit, query.cursor);
    } catch (error) {
      if (error instanceof CatalogInvalidCursorError) {
        throw invalidCursor();
      }

      throw error;
    }
  }

  async getById(id: string): Promise<CatalogCategoryView> {
    const record = await this.repository.getCategory(id);

    if (!record) {
      throw notFound();
    }

    return toCatalogCategoryView(record);
  }

  async create(input: CatalogCategoryCreateInput): Promise<CatalogCategoryView> {
    const timestamp = this.now().toISOString();
    const name = sanitizeCategoryName(input.name);
    const record: CatalogCategoryRecord = {
      id: this.generateId(),
      name,
      normalizedName: normalizeCategoryName(name),
      isActive: true,
      isReserved: false,
      productCount: 0,
      version: 0,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    try {
      await this.repository.createCategory(record);
    } catch (error) {
      throw mapWriteError(error);
    }

    return toCatalogCategoryView(record);
  }

  async update(
    id: string,
    input: CatalogCategoryUpdateInput
  ): Promise<CatalogCategoryView> {
    const current = await this.repository.getCategory(id);

    if (!current) {
      throw notFound();
    }

    if (current.isReserved) {
      throw reservedError();
    }

    if (current.version !== input.expectedVersion) {
      throw versionConflict();
    }

    const name = sanitizeCategoryName(input.name ?? current.name);
    const normalizedName = normalizeCategoryName(name);
    const isActive = input.isActive ?? current.isActive;
    const updated: CatalogCategoryRecord = {
      ...current,
      name,
      normalizedName,
      isActive,
      version: current.version + 1,
      updatedAt: this.now().toISOString()
    };

    try {
      await this.repository.updateCategory(
        updated,
        input.expectedVersion,
        current.normalizedName
      );
    } catch (error) {
      throw mapWriteError(error);
    }

    return toCatalogCategoryView(updated);
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    const current = await this.repository.getCategory(id);

    if (!current) {
      throw notFound();
    }

    if (current.isReserved) {
      throw reservedError();
    }

    if (current.version !== expectedVersion) {
      throw versionConflict();
    }

    if (current.productCount > 0) {
      throw notEmptyError(current.productCount);
    }

    try {
      await this.repository.deleteCategory(current, expectedVersion);
    } catch (error) {
      if (
        error instanceof CatalogCategoryConflictError &&
        error.reason === 'NOT_EMPTY'
      ) {
        const latest = await this.repository.getCategory(id);
        throw notEmptyError(latest?.productCount ?? current.productCount);
      }

      throw mapWriteError(error);
    }
  }

  /**
   * Página real de DynamoDB sobre las asociaciones de la categoría. Los datos
   * completos del producto se resuelven con BatchGetItem solo para los IDs de
   * esta página; no se pagina en memoria.
   */
  async listProducts(
    id: string,
    query: CatalogCategoryProductsQuery
  ): Promise<CatalogCategoryProductPage> {
    const category = await this.repository.getCategory(id);

    if (!category) {
      throw notFound();
    }

    let page;

    try {
      page = await this.repository.listAssociations(
        id,
        query.limit,
        query.cursor
      );
    } catch (error) {
      if (error instanceof CatalogInvalidCursorError) {
        throw invalidCursor();
      }

      throw error;
    }

    const products = await this.products.getByIds(
      page.items.map((association) => association.productId),
      { scope: 'admin', includeDeleted: true, consistentRead: true }
    );
    const byId = new Map(products.map((product) => [product.id, product]));
    const items = page.items
      .map((association) => byId.get(association.productId))
      .filter((product): product is Product => product !== undefined)
      .map(toAdminProductView);

    return {
      items,
      count: items.length,
      ...(page.nextCursor ? { nextCursor: page.nextCursor } : {})
    };
  }

  async getAssignments(productIds: string[]): Promise<CatalogCategoryAssignments> {
    const associations =
      await this.repository.getAssociationsByProducts(productIds);
    const categoryIds = [
      ...new Set([...associations.values()].map((item) => item.categoryId))
    ];
    const categories = await this.repository.getCategoriesByIds(categoryIds);
    const reserved = await this.repository.ensureReserved();
    const fallback = {
      categoryId: reserved.id,
      categoryName: reserved.name,
      isActive: reserved.isActive
    };

    return {
      items: productIds.map((productId) => {
        const association = associations.get(productId);

        if (!association) {
          return { productId, ...fallback };
        }

        const category = categories.get(association.categoryId);

        return category
          ? {
              productId,
              categoryId: category.id,
              categoryName: category.name,
              isActive: category.isActive
            }
          : { productId, ...fallback };
      })
    };
  }

  async assignProduct(
    productId: string,
    categoryId: string
  ): Promise<CatalogProductAssignmentView> {
    const product = await this.products.getById(productId, {
      scope: 'admin',
      includeDeleted: true,
      consistentRead: true
    });

    if (!product) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un producto con ese identificador.'
      );
    }

    const target = await this.repository.getCategory(categoryId);

    if (!target) {
      throw notFound();
    }

    if (!target.isActive) {
      throw new AppError(
        409,
        'CONFLICT',
        'La categoría está desactivada y no admite productos.',
        { categoryId, reason: 'CATEGORY_INACTIVE' }
      );
    }

    const current = await this.repository.getAssociationByProduct(productId);

    if (current?.categoryId !== target.id) {
      try {
        await this.repository.moveProduct({
          productId,
          ...(current ? { fromCategoryId: current.categoryId } : {}),
          toCategoryId: target.id,
          now: this.now().toISOString()
        });
      } catch (error) {
        if (error instanceof CatalogCategoryConflictError) {
          // Otra operación pudo completar el mismo destino. Es idempotente.
          const after = await this.repository.getAssociationByProduct(productId);

          if (after?.categoryId === target.id) {
            return assignment(productId, target);
          }

          throw new AppError(
            409,
            'CONFLICT',
            'La categoría cambió mientras se reasignaba el producto. ' +
              'Recarga e inténtalo de nuevo.',
            { productId, categoryId, reason: 'ASSIGNMENT_CONFLICT' }
          );
        }

        throw error;
      }
    }

    return assignment(productId, target);
  }

  /**
   * Limpieza best-effort al purgar un producto. No altera la purga si falla;
   * el reconciliador puede reparar el contador.
   */
  async removeProduct(productId: string): Promise<void> {
    try {
      await this.repository.removeProduct(productId);
    } catch (error) {
      console.error('[catalog-category]', {
        event: 'remove-product-failed',
        productId,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  /**
   * Crea las categorías iniciales por tipo técnico. Es idempotente: reutiliza
   * las que ya existan por nombre normalizado.
   */
  async seedTechnicalCategories(): Promise<CatalogCategorySeedResult> {
    const categories = new Map<Category, string>();
    const created: string[] = [];

    await this.repository.ensureReserved();

    for (const seed of TECHNICAL_CATEGORY_SEED) {
      const existing = await this.repository.findByName(
        normalizeCategoryName(seed.name)
      );

      if (existing) {
        categories.set(seed.technical, existing.id);
        continue;
      }

      const record = await this.create({ name: seed.name });
      categories.set(seed.technical, record.id);
      created.push(record.id);
    }

    return { categories, created };
  }

  /**
   * Recalcula contadores y elimina asociaciones huérfanas (producto purgado).
   * Recorre cada categoría y cada asociación con paginación real.
   */
  async reconcile(): Promise<CatalogReconcileResult> {
    const counts = new Map<string, number>();
    let categoryCount = 0;
    let removedOrphans = 0;
    let cursor: string | undefined;

    do {
      const page = await this.repository.listCategories(50, cursor);
      cursor = page.nextCursor;

      for (const category of page.items) {
        categoryCount += 1;
        const productIds =
          await this.repository.listAllAssociationProductIds(category.id);
        const existing = new Set(
          (
            await this.products.getByIds(productIds, {
              scope: 'admin',
              includeDeleted: true,
              consistentRead: true
            })
          ).map((product) => product.id)
        );

        for (const productId of productIds) {
          if (!existing.has(productId)) {
            await this.repository.deleteOrphanAssociation(
              category.id,
              productId
            );
            removedOrphans += 1;
          }
        }

        counts.set(category.id, await this.repository.recountCategory(category.id));
      }
    } while (cursor !== undefined);

    return { categories: categoryCount, removedOrphans, counts };
  }
}

function assignment(
  productId: string,
  category: CatalogCategoryRecord
): CatalogProductAssignmentView {
  return {
    productId,
    categoryId: category.id,
    categoryName: category.name,
    isActive: category.isActive
  };
}

function mapWriteError(error: unknown): unknown {
  if (error instanceof CatalogCategoryConflictError) {
    if (error.reason === 'NAME') {
      return new AppError(
        409,
        'CONFLICT',
        'Ya existe una categoría con ese nombre.',
        { reason: 'CATEGORY_NAME_CONFLICT' }
      );
    }

    if (error.reason === 'VERSION') {
      return versionConflict();
    }

    if (error.reason === 'NOT_EMPTY') {
      return notEmptyError(0);
    }

    return new AppError(
      409,
      'CONFLICT',
      'La operación de categoría entró en conflicto. Reinténtalo.',
      { reason: 'CATEGORY_CONFLICT' }
    );
  }

  return error;
}

function notFound(): AppError {
  return new AppError(
    404,
    'NOT_FOUND',
    'No existe una categoría con ese identificador.'
  );
}

function versionConflict(): AppError {
  return new AppError(
    409,
    'CONFLICT',
    'La categoría fue modificada por otra operación. Recarga los datos e ' +
      'inténtalo de nuevo.',
    { reason: 'CATEGORY_VERSION_CONFLICT' }
  );
}

function reservedError(): AppError {
  return new AppError(
    409,
    'CONFLICT',
    `La categoría «${UNCATEGORIZED_CATEGORY_NAME}» es reservada y no se puede ` +
      'renombrar, desactivar ni eliminar.',
    { categoryId: UNCATEGORIZED_CATEGORY_ID, reason: 'RESERVED_CATEGORY' }
  );
}

function notEmptyError(productCount: number): AppError {
  return new AppError(
    409,
    'CONFLICT',
    'La categoría tiene productos asociados. Reasígnalos antes de eliminarla.',
    { productCount, reason: 'CATEGORY_NOT_EMPTY' }
  );
}

function invalidCursor(): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'El cursor no es válido.');
}
