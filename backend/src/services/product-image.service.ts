import { AppError } from '../errors.js';
import {
  ProductImagesCommittedError,
  ProductVersionConflictError,
  type ProductRepository
} from '../repositories/product.repository.js';
import {
  type Product,
  type ProductImage
} from '../schemas/product.js';
import type { User } from '../schemas/user.js';
import { newImageId } from './ids.js';
import { detectImage } from './image-validation.js';
import {
  isMediaDeleteResult,
  type MediaStorage
} from './media-storage.js';

export const MAX_IMAGES_PER_PRODUCT = 8;

export interface GalleryResult {
  productId: string;
  count: number;
  images: ProductImage[];
}

export interface UploadImageResult extends GalleryResult {
  image: ProductImage;
}

export type RemovedImageFileResult =
  | {
      status: 'deleted';
      storageKey: string;
    }
  | {
      status: 'already-absent';
      storageKey: string;
    }
  | {
      status: 'preserved';
      reason: 'shared-reference';
      storageKey: string;
      referencingImageIds: string[];
    }
  | {
      status: 'preserved';
      reason: 'invalid-key';
      storageKey: string;
    }
  | {
      status: 'not-applicable';
      reason: 'missing-storage-key';
    }
  | {
      status: 'delete-failed';
      storageKey: string;
      errorCode: string;
      orphanPossible: true;
    };

export interface RemoveImageResult extends GalleryResult {
  /** Literal de contrato: en HTTP 200 la imagen ya no está en `images`. */
  galleryRemoved: true;
  removedImageId: string;
  /** Resultado físico independiente del resultado de la galería. */
  file: RemovedImageFileResult;
}

type RemovalInspection =
  | { state: 'absent'; product: Product; images: ProductImage[] }
  | { state: 'present'; product: Product; images: ProductImage[] }
  | { state: 'unknown'; cause?: unknown };

function sortImages(images: ProductImage[]): ProductImage[] {
  return [...images].sort(
    (left, right) =>
      left.position - right.position ||
      left.imageId.localeCompare(right.imageId)
  );
}

function normalizeStorageKey(value: string): string {
  // Defensa conservadora para Windows: mayúsculas y separadores.
  return value.replace(/\\/g, '/').toLowerCase();
}

function sharesStorageKey(
  images: ProductImage[],
  targetImageId: string,
  storageKey: string
): ProductImage[] {
  const needle = normalizeStorageKey(storageKey);

  return images.filter(
    (image) =>
      image.imageId !== targetImageId &&
      image.storageKey !== undefined &&
      normalizeStorageKey(image.storageKey) === needle
  );
}

function getErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;

    if (typeof code === 'string' && code.length > 0) {
      return code;
    }
  }

  return 'UNKNOWN';
}

/**
 * Reindexa posiciones y garantiza como máximo una imagen principal.
 * Se aplica antes de escribir para corregir galerías heredadas.
 */
function normalizeImages(images: ProductImage[]): ProductImage[] {
  const sorted = sortImages(images);
  let primarySeen = false;

  return sorted.map((image, index) => {
    const isPrimary = image.isPrimary && !primarySeen;

    if (isPrimary) {
      primarySeen = true;
    }

    return {
      ...image,
      position: index,
      isPrimary
    };
  });
}

function normalizeAfterRemoval(
  images: ProductImage[],
  removedWasPrimary: boolean
): ProductImage[] {
  if (images.length === 0) {
    return [];
  }

  const sorted = sortImages(images);
  const hasPrimary = sorted.some((image) => image.isPrimary);
  const promoteFirst = removedWasPrimary || !hasPrimary;
  let primarySeen = false;

  return sorted.map((image, index) => {
    const isPrimary = promoteFirst
      ? index === 0
      : image.isPrimary && !primarySeen;

    if (isPrimary) {
      primarySeen = true;
    }

    return {
      ...image,
      position: index,
      isPrimary
    };
  });
}

export class ProductImageService {
  constructor(
    private readonly repository: ProductRepository,
    private readonly storage: MediaStorage,
    private readonly now: () => Date = () => new Date()
  ) {}

  async list(productId: string): Promise<GalleryResult> {
    const product = await this.getReadableProduct(productId);
    return this.toGallery(product);
  }

  async upload(
    productId: string,
    data: Buffer | undefined,
    actor: User
  ): Promise<UploadImageResult> {
    if (!data || data.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Debe adjuntar una imagen válida en el campo "image".'
      );
    }

    const product = await this.getWritableProduct(productId);
    const current = normalizeImages(product.images ?? []);

    if (current.length >= MAX_IMAGES_PER_PRODUCT) {
      throw new AppError(
        409,
        'CONFLICT',
        `La galería ya tiene el máximo de ${MAX_IMAGES_PER_PRODUCT} imágenes.`
      );
    }

    const detected = detectImage(data);

    if (
      current.some(
        (image) => image.sha256 !== undefined && image.sha256 === detected.sha256
      )
    ) {
      throw new AppError(
        409,
        'CONFLICT',
        'La imagen ya existe en la galería de este producto.'
      );
    }

    const imageId = newImageId();
    const stored = await this.storage.save({
      productId,
      imageId,
      data,
      format: detected.format
    });

    const image: ProductImage = {
      imageId,
      publicId: stored.publicId ?? `${productId}/${imageId}`,
      secureUrl: stored.secureUrl,
      format: detected.format,
      width: detected.width,
      height: detected.height,
      bytes: detected.sizeBytes,
      ...(stored.resourceVersion !== undefined
        ? { resourceVersion: stored.resourceVersion }
        : {}),
      storageKey: stored.storageKey,
      mimeType: detected.mimeType,
      sizeBytes: detected.sizeBytes,
      sha256: detected.sha256,
      isPrimary: !current.some((candidate) => candidate.isPrimary),
      position: current.length
    };

    try {
      const updated = await this.repository.updateImages(
        productId,
        [...current, image],
        {
          expectedVersion: product.version ?? 0,
          updatedAt: this.now().toISOString(),
          updatedBy: actor.userId
        }
      );

      return {
        ...this.toGallery(updated),
        image
      };
    } catch (error) {
      if (error instanceof ProductImagesCommittedError) {
        if (!error.images.some((candidate) => candidate.imageId === imageId)) {
          this.logIntegrityEvent('upload-committed-inconsistent', {
            productId,
            imageId,
            storageKey: stored.storageKey
          });
          throw new AppError(
            500,
            'INTERNAL_ERROR',
            'La subida fue confirmada, pero la galería confirmada no contiene la imagen.'
          );
        }

        return {
          productId,
          count: error.images.length,
          images: sortImages(error.images),
          image
        };
      }

      const definitelyNotCommitted =
        error instanceof ProductVersionConflictError &&
        error.definitelyNotCommitted;

      // Una lectura fuerte ausente no prueba que la escritura no vaya a
      // confirmarse. Solo se usa para confirmar un commit ya observado.
      const inspection = await this.inspectImageReference(productId, imageId);

      if (inspection.state === 'observed') {
        return {
          ...this.toGallery(inspection.product),
          image
        };
      }

      if (definitelyNotCommitted && inspection.state === 'not-observed') {
        await this.deleteStoredFileIfSafe(stored.storageKey, {
          productId,
          imageId,
          format: detected.format,
          confirmedImages: inspection.product?.images ?? [],
          reason: 'upload-definitely-not-committed'
        });

        throw this.mapRepositoryError(error);
      }

      this.logIntegrityEvent('upload-outcome-unknown', {
        productId,
        imageId,
        storageKey: stored.storageKey,
        definitelyNotCommitted,
        observed: inspection.state
      });

      throw this.mapRepositoryError(error);
    }
  }

  /**
   * Reemplaza el contenido de una imagen existente conservando su posición y
   * su condición de principal. La nueva imagen recibe un `imageId` propio para
   * no mezclar metadatos de dos archivos distintos.
   */
  async replace(
    productId: string,
    imageId: string,
    data: Buffer | undefined,
    actor: User
  ): Promise<UploadImageResult> {
    if (!data || data.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Debe adjuntar una imagen válida en el campo "image".'
      );
    }

    const product = await this.getWritableProduct(productId);
    const current = normalizeImages(product.images ?? []);
    const target = current.find((image) => image.imageId === imageId);

    if (!target) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe esa imagen en la galería del producto.'
      );
    }

    const detected = detectImage(data);

    if (
      current.some(
        (image) =>
          image.imageId !== imageId &&
          image.sha256 !== undefined &&
          image.sha256 === detected.sha256
      )
    ) {
      throw new AppError(
        409,
        'CONFLICT',
        'La imagen ya existe en la galería de este producto.'
      );
    }

    const replacementImageId = newImageId();
    const stored = await this.storage.save({
      productId,
      imageId: replacementImageId,
      data,
      format: detected.format
    });

    const replacement: ProductImage = {
      imageId: replacementImageId,
      publicId: stored.publicId ?? `${productId}/${replacementImageId}`,
      secureUrl: stored.secureUrl,
      format: detected.format,
      width: detected.width,
      height: detected.height,
      bytes: detected.sizeBytes,
      ...(stored.resourceVersion !== undefined
        ? { resourceVersion: stored.resourceVersion }
        : {}),
      storageKey: stored.storageKey,
      mimeType: detected.mimeType,
      sizeBytes: detected.sizeBytes,
      sha256: detected.sha256,
      isPrimary: target.isPrimary,
      position: target.position
    };

    const next = normalizeImages(
      current.map((image) =>
        image.imageId === imageId ? replacement : image
      )
    );

    const deleteReplacedFile = async (
      confirmedImages: ProductImage[]
    ): Promise<void> => {
      await this.deleteStoredFileIfSafe(target.storageKey, {
        productId,
        imageId: target.imageId,
        format: target.format,
        confirmedImages,
        reason: 'replace-success'
      });
    };

    try {
      const updated = await this.repository.updateImages(productId, next, {
        expectedVersion: product.version ?? 0,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId
      });

      await deleteReplacedFile(updated.images ?? []);

      return {
        ...this.toGallery(updated),
        image: replacement
      };
    } catch (error) {
      if (error instanceof ProductImagesCommittedError) {
        if (
          !error.images.some(
            (candidate) => candidate.imageId === replacementImageId
          )
        ) {
          this.logIntegrityEvent('replace-committed-inconsistent', {
            productId,
            imageId,
            replacementImageId,
            storageKey: stored.storageKey
          });
          throw new AppError(
            500,
            'INTERNAL_ERROR',
            'El reemplazo fue confirmado, pero la galería confirmada no contiene la nueva imagen.'
          );
        }

        await deleteReplacedFile(error.images);

        return {
          productId,
          count: error.images.length,
          images: sortImages(error.images),
          image: replacement
        };
      }

      const definitelyNotCommitted =
        error instanceof ProductVersionConflictError &&
        error.definitelyNotCommitted;

      const inspection = await this.inspectImageReference(
        productId,
        replacementImageId
      );

      if (inspection.state === 'observed') {
        await deleteReplacedFile(inspection.product.images ?? []);

        return {
          ...this.toGallery(inspection.product),
          image: replacement
        };
      }

      if (definitelyNotCommitted && inspection.state === 'not-observed') {
        await this.deleteStoredFileIfSafe(stored.storageKey, {
          productId,
          imageId: replacementImageId,
          format: detected.format,
          confirmedImages: inspection.product?.images ?? [],
          reason: 'replace-definitely-not-committed'
        });

        throw this.mapRepositoryError(error);
      }

      this.logIntegrityEvent('replace-outcome-unknown', {
        productId,
        imageId,
        replacementImageId,
        storageKey: stored.storageKey,
        definitelyNotCommitted,
        observed: inspection.state
      });

      throw this.mapRepositoryError(error);
    }
  }

  async setPrimary(
    productId: string,
    imageId: string,
    actor: User
  ): Promise<UploadImageResult> {
    const product = await this.getWritableProduct(productId);
    const current = normalizeImages(product.images ?? []);
    const target = current.find((image) => image.imageId === imageId);

    if (!target) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe esa imagen en la galería del producto.'
      );
    }

    const next = current.map((image) => ({
      ...image,
      isPrimary: image.imageId === imageId
    }));

    try {
      const updated = await this.repository.updateImages(productId, next, {
        expectedVersion: product.version ?? 0,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId
      });

      return {
        ...this.toGallery(updated),
        image: next.find((image) => image.imageId === imageId) ?? target
      };
    } catch (error) {
      if (error instanceof ProductImagesCommittedError) {
        const confirmed = error.images.find(
          (candidate) => candidate.imageId === imageId
        );

        if (!confirmed) {
          this.logIntegrityEvent('set-primary-committed-inconsistent', {
            productId,
            imageId
          });
          throw new AppError(
            500,
            'INTERNAL_ERROR',
            'El cambio de principal fue confirmado, pero la galería confirmada no contiene la imagen.'
          );
        }

        return {
          productId,
          count: error.images.length,
          images: sortImages(error.images),
          image: confirmed
        };
      }

      throw this.mapRepositoryError(error);
    }
  }

  async remove(
    productId: string,
    imageId: string,
    actor: User
  ): Promise<RemoveImageResult> {
    const product = await this.getWritableProduct(productId);
    const current = normalizeImages(product.images ?? []);
    const target = current.find((image) => image.imageId === imageId);

    if (!target) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe esa imagen en la galería del producto.'
      );
    }

    const remaining = normalizeAfterRemoval(
      current.filter((image) => image.imageId !== imageId),
      target.isPrimary
    );

    let updated: Product;

    try {
      updated = await this.repository.updateImages(productId, remaining, {
        expectedVersion: product.version ?? 0,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId
      });
    } catch (error) {
      if (error instanceof ProductImagesCommittedError) {
        const confirmedImages = error.images ?? [];

        if (confirmedImages.some((image) => image.imageId === imageId)) {
          this.logIntegrityEvent('remove-committed-inconsistent', {
            productId,
            imageId,
            storageKey: target.storageKey
          });
          throw new AppError(
            500,
            'INTERNAL_ERROR',
            'La galería confirmada sigue conteniendo la imagen; no se eliminó el archivo.'
          );
        }

        const file = await this.deleteStoredFileIfSafe(target.storageKey, {
          productId,
          imageId,
          format: target.format,
          confirmedImages,
          reason: 'remove-committed'
        });

        return {
          productId,
          galleryRemoved: true,
          count: confirmedImages.length,
          images: sortImages(confirmedImages),
          removedImageId: imageId,
          file
        };
      }

      if (
        error instanceof ProductVersionConflictError &&
        error.definitelyNotCommitted
      ) {
        this.logIntegrityEvent('remove-definitely-not-committed', {
          productId,
          imageId,
          storageKey: target.storageKey,
          expectedVersion: product.version ?? 0
        });

        throw this.mapRepositoryError(error);
      }

      // Error genérico o conflicto ambiguo: la escritura pudo confirmarse.
      // La lectura fuerte solo reduce la ambigüedad; no es una transacción.
      this.logIntegrityEvent('remove-ambiguous', {
        productId,
        imageId,
        storageKey: target.storageKey,
        format: target.format,
        expectedVersion: product.version ?? 0,
        errorName: error instanceof Error ? error.name : typeof error,
        definitelyNotCommitted: false,
        orphanPossible: true
      });

      return this.resolveAmbiguousRemoval(
        productId,
        imageId,
        target,
        error
      );
    }

    const confirmedImages = updated.images ?? [];

    if (confirmedImages.some((image) => image.imageId === imageId)) {
      this.logIntegrityEvent('remove-target-still-present', {
        productId,
        imageId,
        storageKey: target.storageKey
      });
      throw new AppError(
        500,
        'INTERNAL_ERROR',
        'La galería no quedó en el estado esperado; no se eliminó el archivo.'
      );
    }

    const file = await this.deleteStoredFileIfSafe(target.storageKey, {
      productId,
      imageId,
      format: target.format,
      confirmedImages,
      reason: 'remove-success'
    });

    return {
      productId,
      galleryRemoved: true,
      count: confirmedImages.length,
      images: sortImages(confirmedImages),
      removedImageId: imageId,
      file
    };
  }

  /**
   * Resuelve un error ambiguo de `updateImages` en la eliminación.
   *
   * La lectura fuerte no hace atómica la operación: solo permite distinguir
   * entre una galería confirmada sin la imagen, una galería que todavía la
   * contiene y un resultado desconocido. En los dos últimos casos nunca se
   * borra el archivo.
   */
  private async resolveAmbiguousRemoval(
    productId: string,
    imageId: string,
    target: ProductImage,
    error: unknown
  ): Promise<RemoveImageResult> {
    const inspection = await this.inspectRemovalOutcome(productId, imageId);

    if (inspection.state === 'unknown') {
      this.logIntegrityEvent('remove-ambiguous-unknown', {
        productId,
        imageId,
        storageKey: target.storageKey,
        format: target.format,
        errorName: error instanceof Error ? error.name : typeof error,
        causeName:
          inspection.cause instanceof Error
            ? inspection.cause.name
            : typeof inspection.cause,
        causeCode: getErrorCode(inspection.cause)
      });

      if (error instanceof ProductVersionConflictError) {
        throw this.mapRepositoryError(error);
      }

      throw new AppError(
        500,
        'INTERNAL_ERROR',
        'No se pudo confirmar el resultado de la eliminación; el archivo se conserva.'
      );
    }

    if (inspection.state === 'present') {
      this.logIntegrityEvent('remove-ambiguous-present', {
        productId,
        imageId,
        storageKey: target.storageKey,
        inspectionVersion: inspection.product.version ?? 0,
        errorName: error instanceof Error ? error.name : typeof error
      });

      if (error instanceof ProductVersionConflictError) {
        throw this.mapRepositoryError(error);
      }

      throw new AppError(
        500,
        'INTERNAL_ERROR',
        'La galería confirmada todavía contiene la imagen; el archivo se conserva.'
      );
    }

    this.logIntegrityEvent('remove-ambiguous-absent', {
      productId,
      imageId,
      storageKey: target.storageKey,
      format: target.format,
      inspectionVersion: inspection.product.version ?? 0,
      count: inspection.images.length
    });

    const file = await this.deleteStoredFileIfSafe(target.storageKey, {
      productId,
      imageId,
      format: target.format,
      confirmedImages: inspection.images,
      reason: 'remove-ambiguous-observed-absent'
    });

    return {
      productId,
      galleryRemoved: true,
      count: inspection.images.length,
      images: sortImages(inspection.images),
      removedImageId: imageId,
      file
    };
  }

  private async inspectRemovalOutcome(
    productId: string,
    imageId: string
  ): Promise<RemovalInspection> {
    try {
      const product = await this.repository.getById(productId, {
        scope: 'admin',
        consistentRead: true
      });

      // Producto inexistente: no equivale a "imagen ausente". El resultado de
      // la escritura sigue siendo desconocido.
      if (!product) {
        return { state: 'unknown' };
      }

      const images = product.images ?? [];

      return images.some((image) => image.imageId === imageId)
        ? { state: 'present', product, images }
        : { state: 'absent', product, images };
    } catch (cause) {
      return { state: 'unknown', cause };
    }
  }

  private async inspectImageReference(
    productId: string,
    imageId: string
  ): Promise<
    | { state: 'observed'; product: Product }
    | { state: 'not-observed'; product: Product | null }
    | { state: 'unknown' }
  > {
    try {
      const product = await this.repository.getById(productId, {
        scope: 'admin',
        consistentRead: true
      });

      if (!product) {
        return { state: 'not-observed', product: null };
      }

      return (product.images ?? []).some(
        (candidate) => candidate.imageId === imageId
      )
        ? { state: 'observed', product }
        : { state: 'not-observed', product };
    } catch {
      return { state: 'unknown' };
    }
  }

  private async deleteStoredFileIfSafe(
    storageKey: string | undefined,
    context: {
      productId: string;
      imageId: string;
      format: string | undefined;
      confirmedImages: ProductImage[];
      reason: string;
    }
  ): Promise<RemovedImageFileResult> {
    if (storageKey === undefined) {
      this.logIntegrityEvent('storage-key-missing', {
        productId: context.productId,
        imageId: context.imageId,
        reason: context.reason
      });
      return { status: 'not-applicable', reason: 'missing-storage-key' };
    }

    const referencing = sharesStorageKey(
      context.confirmedImages,
      context.imageId,
      storageKey
    );

    if (referencing.length > 0) {
      const referencingImageIds = referencing.map((image) => image.imageId);

      this.logIntegrityEvent('storage-key-shared', {
        productId: context.productId,
        imageId: context.imageId,
        storageKey,
        referencingImageIds,
        reason: context.reason
      });

      return {
        status: 'preserved',
        reason: 'shared-reference',
        storageKey,
        referencingImageIds
      };
    }

    if (
      !this.storage.isOwnKey(
        storageKey,
        context.productId,
        context.imageId,
        context.format
      )
    ) {
      this.logIntegrityEvent('storage-key-invalid', {
        productId: context.productId,
        imageId: context.imageId,
        storageKey,
        reason: context.reason
      });
      return { status: 'preserved', reason: 'invalid-key', storageKey };
    }

    try {
      const result: unknown = await this.storage.delete(storageKey);

      if (!isMediaDeleteResult(result)) {
        this.logIntegrityEvent('storage-delete-invalid-result', {
          productId: context.productId,
          imageId: context.imageId,
          storageKey,
          resultType: typeof result,
          reason: context.reason
        });

        return {
          status: 'delete-failed',
          storageKey,
          errorCode: 'INVALID_DELETE_RESULT',
          orphanPossible: true
        };
      }

      this.logIntegrityEvent(
        result === 'deleted'
          ? 'storage-file-deleted'
          : 'storage-file-already-absent',
        {
          productId: context.productId,
          imageId: context.imageId,
          storageKey,
          reason: context.reason
        }
      );

      return { status: result, storageKey };
    } catch (error) {
      this.logIntegrityEvent('storage-delete-failed', {
        productId: context.productId,
        imageId: context.imageId,
        storageKey,
        reason: context.reason,
        errorCode: getErrorCode(error),
        errorMessage: error instanceof Error ? error.message : String(error)
      });

      return {
        status: 'delete-failed',
        storageKey,
        errorCode: getErrorCode(error),
        orphanPossible: true
      };
    }
  }

  private logIntegrityEvent(
    event: string,
    details: Record<string, unknown>
  ): void {
    console.error('[media-integrity]', { event, ...details });
  }

  private async getReadableProduct(productId: string): Promise<Product> {
    const product = await this.repository.getById(productId, {
      scope: 'admin',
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

  private async getWritableProduct(productId: string): Promise<Product> {
    const product = await this.getReadableProduct(productId);

    if (product.purgeState !== undefined) {
      throw new AppError(
        409,
        'CONFLICT',
        'El producto tiene una eliminación definitiva en curso o fallida y no ' +
          'admite cambios de imágenes.',
        { productId, reason: 'PURGE_IN_PROGRESS' }
      );
    }

    // TECHSTORE-PRODUCT-LIFECYCLE-01: los productos inactivos (soft delete)
    // conservan su galería y ahora admiten administración. La exclusión
    // comercial sigue garantizada por el scope `commercial` del repositorio.
    return product;
  }

  private toGallery(product: Product): GalleryResult {
    const images = sortImages(product.images ?? []);

    return {
      productId: product.id,
      count: images.length,
      images
    };
  }

  private mapRepositoryError(error: unknown): Error {
    if (error instanceof ProductVersionConflictError) {
      return new AppError(
        409,
        'CONFLICT',
        'El producto fue modificado por otra operación; reintente.'
      );
    }

    return error instanceof Error
      ? error
      : new Error('No se pudo actualizar la galería del producto.');
  }
}
