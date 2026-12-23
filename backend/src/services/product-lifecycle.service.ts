import { AppError } from '../errors.js';
import {
  normalizeStorageKey,
  ProductVersionConflictError,
  type ProductRepository
} from '../repositories/product.repository.js';
import {
  isProductDeleted,
  toAdminProductView,
  type AdminProductView,
  type Product,
  type ProductPurgeFileResult,
  type ProductPurgeResult
} from '../schemas/product.js';
import type { User } from '../schemas/user.js';
import type { MediaStorage } from './media-storage.js';

/**
 * Tiempo máximo que una purga puede mantener el *lease* antes de considerarse
 * abandonada. Un reintento puede reclamarla pasado este intervalo.
 */
const PURGE_LEASE_MS = 5 * 60 * 1000;

/** Limpieza de la asociación comercial al purgar un producto. */
export interface CatalogCategoryCleanup {
  removeProduct(productId: string): Promise<void>;
}

/**
 * Ciclo de vida administrativo de productos.
 *
 * - `reactivate`: revierte la baja lógica sin tocar id, datos ni galería.
 * - `purge`: elimina definitivamente un producto inactivo, protege archivos
 *   compartidos y deja un estado reintentable ante fallos parciales.
 */
export class ProductLifecycleService {
  constructor(
    private readonly repository: ProductRepository,
    private readonly storage: MediaStorage,
    private readonly now: () => Date = () => new Date(),
    private readonly categories?: CatalogCategoryCleanup
  ) {}

  async reactivate(
    id: string,
    expectedVersion: number,
    actor: User
  ): Promise<AdminProductView> {
    const product = await this.getExistingProduct(id);
    this.assertExpectedVersion(product, expectedVersion);

    if (!isProductDeleted(product)) {
      throw new AppError(
        409,
        'CONFLICT',
        'El producto ya está activo; no requiere reactivación.',
        { productId: id, reason: 'ALREADY_ACTIVE' }
      );
    }

    if (product.purgeState !== undefined) {
      throw new AppError(
        409,
        'CONFLICT',
        'El producto tiene una eliminación definitiva en curso o fallida. ' +
          'Completa o reintenta la purga antes de reactivarlo.',
        { productId: id, reason: 'PURGE_IN_PROGRESS' }
      );
    }

    try {
      const restored = await this.repository.restore(id, {
        expectedVersion,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId
      });

      return toAdminProductView(restored);
    } catch (error) {
      throw this.mapVersionConflict(error, id);
    }
  }

  async purge(
    id: string,
    expectedVersion: number,
    confirmation: string,
    actor: User
  ): Promise<ProductPurgeResult> {
    const product = await this.getExistingProduct(id);
    this.assertExpectedVersion(product, expectedVersion);

    if (!isProductDeleted(product)) {
      throw new AppError(
        409,
        'CONFLICT',
        'Solo se puede eliminar definitivamente un producto inactivo. ' +
          'Desactívalo primero.',
        { productId: id, reason: 'PRODUCT_ACTIVE' }
      );
    }

    if (confirmation !== id) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'La confirmación debe coincidir exactamente con el identificador del producto.',
        { productId: id, reason: 'CONFIRMATION_MISMATCH' }
      );
    }

    if (this.isPurgeLeaseActive(product)) {
      throw new AppError(
        409,
        'CONFLICT',
        'Ya hay una eliminación definitiva en curso para este producto.',
        { productId: id, reason: 'PURGE_IN_PROGRESS' }
      );
    }

    const timestamp = this.now().toISOString();
    let claimed: Product;

    try {
      claimed = await this.repository.claimPurge(id, {
        expectedVersion,
        updatedAt: timestamp,
        updatedBy: actor.userId,
        leaseCutoff: new Date(
          this.now().getTime() - PURGE_LEASE_MS
        ).toISOString()
      });
    } catch (error) {
      throw this.mapVersionConflict(error, id);
    }

    const images = claimed.images ?? [];
    const keys = [
      ...new Set(
        images
          .map((image) => image.storageKey)
          .filter((key): key is string => key !== undefined)
      )
    ];

    let references: Map<string, string[]>;

    try {
      references = await this.repository.findStorageKeyReferences(keys, id);
    } catch (error) {
      const reason = `No se pudieron verificar las referencias de archivos: ${
        error instanceof Error ? error.message : String(error)
      }`;

      await this.markFailed(claimed, reason, actor);
      throw new AppError(
        502,
        'UPSTREAM_ERROR',
        'No se pudo verificar si los archivos están compartidos; la fila se conserva para reintentar.',
        {
          productId: id,
          purged: false,
          state: 'failed',
          files: [],
          error: reason
        } satisfies ProductPurgeResult
      );
    }

    const files: ProductPurgeFileResult[] = [];
    const byKey = new Map<string, ProductPurgeFileResult>();

    for (const image of images) {
      if (image.storageKey === undefined) {
        files.push({
          imageId: image.imageId,
          status: 'not-applicable',
          reason: 'missing-storage-key'
        });
        continue;
      }

      const normalized = normalizeStorageKey(image.storageKey);
      const previous = byKey.get(normalized);

      if (previous !== undefined) {
        // La misma clave ya se resolvió en esta purga; no se vuelve a borrar.
        files.push({ ...previous, imageId: image.imageId });
        continue;
      }

      const referencingProductIds = references.get(normalized) ?? [];

      if (referencingProductIds.length > 0) {
        const preserved: ProductPurgeFileResult = {
          imageId: image.imageId,
          storageKey: image.storageKey,
          status: 'preserved',
          reason: 'shared-reference',
          referencingProductIds
        };

        byKey.set(normalized, preserved);
        files.push(preserved);
        continue;
      }

      if (
        !this.storage.isOwnKey(
          image.storageKey,
          id,
          image.imageId,
          image.format
        )
      ) {
        const preserved: ProductPurgeFileResult = {
          imageId: image.imageId,
          storageKey: image.storageKey,
          status: 'preserved',
          reason: 'invalid-key'
        };

        byKey.set(normalized, preserved);
        files.push(preserved);
        continue;
      }

      try {
        const result = await this.storage.delete(image.storageKey);
        const resolved: ProductPurgeFileResult = {
          imageId: image.imageId,
          storageKey: image.storageKey,
          status: result
        };

        byKey.set(normalized, resolved);
        files.push(resolved);
      } catch (error) {
        const failed: ProductPurgeFileResult = {
          imageId: image.imageId,
          storageKey: image.storageKey,
          status: 'delete-failed',
          errorCode:
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            typeof (error as { code?: unknown }).code === 'string'
              ? (error as { code: string }).code
              : 'UNKNOWN'
        };

        byKey.set(normalized, failed);
        files.push(failed);
      }
    }

    const failures = files.filter((file) => file.status === 'delete-failed');

    if (failures.length > 0) {
      const reason =
        `No se pudieron eliminar ${failures.length} archivo(s) de ` +
        `${id}. La fila se conserva para reintentar.`;
      const result: ProductPurgeResult = {
        productId: id,
        purged: false,
        state: 'failed',
        files,
        error: reason
      };

      await this.markFailed(claimed, reason, actor);
      throw new AppError(502, 'UPSTREAM_ERROR', reason, result);
    }

    try {
      await this.repository.hardDelete(id, {
        expectedVersion: claimed.version ?? 0,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId
      });
    } catch (error) {
      if (error instanceof ProductVersionConflictError) {
        throw new AppError(
          409,
          'CONFLICT',
          'La eliminación definitiva no pudo confirmarse porque el producto ' +
            'cambió. Reintenta la purga.',
          { productId: id, reason: 'PURGE_CONFLICT' }
        );
      }

      throw error;
    }

    const result: ProductPurgeResult = {
      productId: id,
      purged: true,
      state: 'completed',
      files
    };

    try {
      await this.categories?.removeProduct(id);
    } catch (error) {
      console.error('[product-purge]', {
        event: 'category-cleanup-failed',
        productId: id,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    console.info('[product-purge]', {
      event: 'completed',
      productId: id,
      files: files.length
    });

    return result;
  }

  private async getExistingProduct(id: string): Promise<Product> {
    const product = await this.repository.getById(id, {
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

    return product;
  }

  private assertExpectedVersion(
    product: Product,
    expectedVersion: number
  ): void {
    if ((product.version ?? 0) !== expectedVersion) {
      throw new AppError(
        409,
        'CONFLICT',
        'El producto fue modificado por otra operación. Recargue los datos e ' +
          'inténtelo de nuevo.',
        { productId: product.id, reason: 'VERSION_CONFLICT' }
      );
    }
  }

  private isPurgeLeaseActive(product: Product): boolean {
    if (product.purgeState !== 'purging') {
      return false;
    }

    if (product.purgeRequestedAt === undefined) {
      return true;
    }

    const requestedAt = Date.parse(product.purgeRequestedAt);

    if (!Number.isFinite(requestedAt)) {
      return true;
    }

    return this.now().getTime() - requestedAt < PURGE_LEASE_MS;
  }

  private async markFailed(
    product: Product,
    reason: string,
    actor: User
  ): Promise<void> {
    try {
      await this.repository.markPurgeFailed(product.id, {
        expectedVersion: product.version ?? 0,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId,
        reason: reason.slice(0, 300)
      });
    } catch (error) {
      console.error('[product-purge]', {
        event: 'mark-failed-error',
        productId: product.id,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  private mapVersionConflict(error: unknown, id: string): unknown {
    if (error instanceof ProductVersionConflictError) {
      return new AppError(
        409,
        'CONFLICT',
        'El producto fue modificado por otra operación. Recargue los datos e ' +
          'inténtelo de nuevo.',
        { productId: id, reason: 'VERSION_CONFLICT' }
      );
    }

    return error;
  }
}
