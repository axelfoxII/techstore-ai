import {
  CatalogCategoryConflictError,
  CatalogCategoryNotFoundError,
  CatalogInvalidCursorError,
  createReservedCategoryRecord,
  type CatalogCategoryRepository,
  type MoveProductInput
} from '../src/repositories/catalog-category.repository.js';
import type {
  CatalogCategoryAssociation,
  CatalogCategoryAssociationPage,
  CatalogCategoryPage,
  CatalogCategoryRecord
} from '../src/schemas/catalog-category.js';

function clone<T>(value: T): T {
  return structuredClone(value);
}

function encodeOffset(offset: number): string {
  return Buffer.from(JSON.stringify({ offset }), 'utf8').toString('base64url');
}

function decodeOffset(cursor?: string): number {
  if (cursor === undefined) {
    return 0;
  }

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8')
    );

    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'offset' in parsed &&
      Number.isInteger((parsed as { offset: unknown }).offset) &&
      (parsed as { offset: number }).offset >= 0
    ) {
      return (parsed as { offset: number }).offset;
    }
  } catch {
    // Se traduce abajo.
  }

  throw new CatalogInvalidCursorError();
}

/**
 * Repositorio de categorías en memoria con semántica transaccional: todas las
 * validaciones de `moveProduct` se ejecutan antes de mutar, de modo que un
 * conflicto no deja estado parcial.
 */
export class InMemoryCatalogCategoryRepository
  implements CatalogCategoryRepository
{
  readonly categories = new Map<string, CatalogCategoryRecord>();
  readonly nameLocks = new Map<string, string>();
  readonly forward = new Map<string, Map<string, CatalogCategoryAssociation>>();
  readonly inverse = new Map<string, string>();
  failNextMove = false;

  constructor() {
    const reserved = createReservedCategoryRecord(
      new Date('2026-01-01T00:00:00.000Z')
    );
    this.categories.set(reserved.id, reserved);
    this.nameLocks.set(reserved.normalizedName, reserved.id);
  }

  async listCategories(
    limit: number,
    cursor?: string
  ): Promise<CatalogCategoryPage> {
    const all = [...this.categories.values()].sort((left, right) =>
      left.id.localeCompare(right.id)
    );
    const start = decodeOffset(cursor);
    const slice = all.slice(start, start + limit);
    const next = start + slice.length;

    return {
      items: slice.map((record) => ({
        id: record.id,
        name: record.name,
        isActive: record.isActive,
        isReserved: record.isReserved,
        productCount: record.productCount,
        version: record.version,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt
      })),
      ...(next < all.length ? { nextCursor: encodeOffset(next) } : {})
    };
  }

  async getCategory(id: string): Promise<CatalogCategoryRecord | null> {
    const record = this.categories.get(id);
    return record ? clone(record) : null;
  }

  async findByName(
    normalizedName: string
  ): Promise<CatalogCategoryRecord | null> {
    const id = this.nameLocks.get(normalizedName);
    return id ? this.getCategory(id) : null;
  }

  async getCategoriesByIds(
    ids: string[]
  ): Promise<Map<string, CatalogCategoryRecord>> {
    const found = new Map<string, CatalogCategoryRecord>();

    for (const id of ids) {
      const record = this.categories.get(id);

      if (record) {
        found.set(id, clone(record));
      }
    }

    return found;
  }

  async createCategory(record: CatalogCategoryRecord): Promise<void> {
    if (this.nameLocks.has(record.normalizedName)) {
      throw new CatalogCategoryConflictError('NAME');
    }

    if (this.categories.has(record.id)) {
      throw new CatalogCategoryConflictError('NAME');
    }

    this.categories.set(record.id, clone(record));
    this.nameLocks.set(record.normalizedName, record.id);
  }

  async updateCategory(
    record: CatalogCategoryRecord,
    expectedVersion: number,
    previousNormalizedName: string
  ): Promise<void> {
    const current = this.categories.get(record.id);

    if (!current) {
      throw new CatalogCategoryNotFoundError();
    }

    if (current.version !== expectedVersion) {
      throw new CatalogCategoryConflictError('VERSION');
    }

    if (record.normalizedName !== previousNormalizedName) {
      const owner = this.nameLocks.get(record.normalizedName);

      if (owner !== undefined && owner !== record.id) {
        throw new CatalogCategoryConflictError('NAME');
      }

      this.nameLocks.delete(previousNormalizedName);
      this.nameLocks.set(record.normalizedName, record.id);
    }

    this.categories.set(record.id, clone(record));
  }

  async deleteCategory(
    record: CatalogCategoryRecord,
    expectedVersion: number
  ): Promise<void> {
    const current = this.categories.get(record.id);

    if (!current) {
      throw new CatalogCategoryNotFoundError();
    }

    if (current.version !== expectedVersion) {
      throw new CatalogCategoryConflictError('VERSION');
    }

    if (current.productCount > 0) {
      throw new CatalogCategoryConflictError('NOT_EMPTY');
    }

    this.categories.delete(record.id);
    this.nameLocks.delete(current.normalizedName);
  }

  async listAssociations(
    categoryId: string,
    limit: number,
    cursor?: string
  ): Promise<CatalogCategoryAssociationPage> {
    const all = [...(this.forward.get(categoryId)?.values() ?? [])].sort(
      (left, right) => left.productId.localeCompare(right.productId)
    );
    const start = decodeOffset(cursor);
    const slice = all.slice(start, start + limit);
    const next = start + slice.length;

    return {
      items: slice.map(clone),
      ...(next < all.length ? { nextCursor: encodeOffset(next) } : {})
    };
  }

  async getAssociationByProduct(
    productId: string
  ): Promise<CatalogCategoryAssociation | null> {
    const categoryId = this.inverse.get(productId);

    if (!categoryId) {
      return null;
    }

    const association = this.forward.get(categoryId)?.get(productId);
    return association ? clone(association) : null;
  }

  async getAssociationsByProducts(
    productIds: string[]
  ): Promise<Map<string, CatalogCategoryAssociation>> {
    const found = new Map<string, CatalogCategoryAssociation>();

    for (const productId of productIds) {
      const association = await this.getAssociationByProduct(productId);

      if (association) {
        found.set(productId, association);
      }
    }

    return found;
  }

  async moveProduct(input: MoveProductInput): Promise<void> {
    if (this.failNextMove) {
      this.failNextMove = false;
      throw new CatalogCategoryConflictError('CONCURRENT');
    }

    const { productId, fromCategoryId, toCategoryId, now } = input;

    if (fromCategoryId === toCategoryId) {
      return;
    }

    const target = this.categories.get(toCategoryId);

    if (!target || !target.isActive) {
      throw new CatalogCategoryConflictError('CONCURRENT');
    }

    let source: CatalogCategoryRecord | undefined;

    if (fromCategoryId !== undefined) {
      source = this.categories.get(fromCategoryId);

      if (!source || source.productCount <= 0) {
        throw new CatalogCategoryConflictError('CONCURRENT');
      }

      if (
        this.inverse.get(productId) !== fromCategoryId ||
        !this.forward.get(fromCategoryId)?.has(productId)
      ) {
        throw new CatalogCategoryConflictError('CONCURRENT');
      }
    } else if (this.inverse.has(productId)) {
      throw new CatalogCategoryConflictError('CONCURRENT');
    }

    if (this.forward.get(toCategoryId)?.has(productId)) {
      throw new CatalogCategoryConflictError('CONCURRENT');
    }

    if (source) {
      this.forward.get(fromCategoryId!)?.delete(productId);
      this.inverse.delete(productId);
      source.productCount -= 1;
      source.version += 1;
      source.updatedAt = now;
    }

    const association: CatalogCategoryAssociation = {
      categoryId: toCategoryId,
      productId,
      createdAt: now,
      updatedAt: now
    };
    const bucket =
      this.forward.get(toCategoryId) ??
      new Map<string, CatalogCategoryAssociation>();
    bucket.set(productId, association);
    this.forward.set(toCategoryId, bucket);
    this.inverse.set(productId, toCategoryId);
    target.productCount += 1;
    target.version += 1;
    target.updatedAt = now;
  }

  async removeProduct(productId: string): Promise<boolean> {
    const categoryId = this.inverse.get(productId);

    if (!categoryId) {
      return false;
    }

    this.forward.get(categoryId)?.delete(productId);
    this.inverse.delete(productId);
    const category = this.categories.get(categoryId);

    if (category && category.productCount > 0) {
      category.productCount -= 1;
      category.version += 1;
    }

    return true;
  }

  async recountCategory(categoryId: string): Promise<number> {
    const category = this.categories.get(categoryId);

    if (!category) {
      throw new CatalogCategoryNotFoundError();
    }

    const count = this.forward.get(categoryId)?.size ?? 0;
    category.productCount = count;
    category.version += 1;
    return count;
  }

  async listAllAssociationProductIds(categoryId: string): Promise<string[]> {
    return [...(this.forward.get(categoryId)?.keys() ?? [])].sort();
  }

  async deleteOrphanAssociation(
    categoryId: string,
    productId: string
  ): Promise<void> {
    this.forward.get(categoryId)?.delete(productId);
    this.inverse.delete(productId);
  }

  async ensureReserved(): Promise<CatalogCategoryRecord> {
    const reserved = this.categories.get('uncategorized');

    if (reserved) {
      return clone(reserved);
    }

    const record = createReservedCategoryRecord(
      new Date('2026-01-01T00:00:00.000Z')
    );
    this.categories.set(record.id, record);
    this.nameLocks.set(record.normalizedName, record.id);
    return clone(record);
  }

  /** Utilidades de prueba. */
  seedCategory(
    record: Pick<CatalogCategoryRecord, 'id' | 'name'> &
      Partial<CatalogCategoryRecord>
  ): CatalogCategoryRecord {
    const now = '2026-01-01T00:00:00.000Z';
    const full: CatalogCategoryRecord = {
      normalizedName: record.name.trim().toLowerCase(),
      isActive: true,
      isReserved: false,
      productCount: 0,
      version: 0,
      createdAt: now,
      updatedAt: now,
      ...record
    };
    this.categories.set(full.id, clone(full));
    this.nameLocks.set(full.normalizedName, full.id);
    return clone(full);
  }

  seedAssociation(categoryId: string, productId: string): void {
    const now = '2026-01-01T00:00:00.000Z';
    const association: CatalogCategoryAssociation = {
      categoryId,
      productId,
      createdAt: now,
      updatedAt: now
    };
    const bucket =
      this.forward.get(categoryId) ??
      new Map<string, CatalogCategoryAssociation>();
    bucket.set(productId, association);
    this.forward.set(categoryId, bucket);
    this.inverse.set(productId, categoryId);
    const category = this.categories.get(categoryId);

    if (category) {
      category.productCount += 1;
    }
  }

  setActive(categoryId: string, isActive: boolean): void {
    const category = this.categories.get(categoryId);

    if (category) {
      category.isActive = isActive;
      category.version += 1;
    }
  }
}
