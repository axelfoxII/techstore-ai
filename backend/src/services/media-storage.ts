import { randomUUID } from 'node:crypto';
import {
  mkdir,
  rename,
  rmdir,
  stat,
  unlink,
  writeFile
} from 'node:fs/promises';
import path from 'node:path';
import type { ImageFormat } from './image-validation.js';

export interface StoredImageFile {
  /**
   * Clave opaca del proveedor. En local es una ruta relativa dentro de
   * `MEDIA_DIR`; en Cloudinary es el `public_id` remoto.
   */
  storageKey: string;
  /** URL segura de entrega (relativa en local, absoluta en Cloudinary). */
  secureUrl: string;
  /** `public_id` de Cloudinary cuando el proveedor lo expone. */
  publicId?: string;
  /** Versión de recurso remota, útil para invalidación de caché. */
  resourceVersion?: number;
}

export interface SaveImageInput {
  productId: string;
  imageId: string;
  data: Buffer;
  format: ImageFormat;
}

export type MediaDeleteResult = 'deleted' | 'already-absent';

export interface MediaStorage {
  /** Raíz física si el almacenamiento es local; `undefined` si no aplica. */
  readonly root?: string;
  save(input: SaveImageInput): Promise<StoredImageFile>;
  delete(storageKey: string): Promise<MediaDeleteResult>;
  exists(storageKey: string): Promise<boolean>;
  /**
   * Comprueba que `storageKey` corresponda exactamente a la imagen esperada.
   * Evita borrar claves heredadas, manipuladas o de otro producto.
   */
  isOwnKey(
    storageKey: string,
    productId: string,
    imageId: string,
    format: string | undefined
  ): boolean;
}

const FORMAT_EXTENSION: Record<ImageFormat, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp'
};

/**
 * Valida en tiempo de ejecución el retorno de `MediaStorage.delete`. Los
 * tipos se borran al ejecutar, por lo que un doble o una implementación
 * alternativa podría devolver un valor no reconocido.
 */
export function isMediaDeleteResult(
  value: unknown
): value is MediaDeleteResult {
  return value === 'deleted' || value === 'already-absent';
}

/**
 * Clave canónica generada por el servidor para una imagen.
 */
export function storageKeyFor(
  productId: string,
  imageId: string,
  format: ImageFormat
): string {
  const extension = FORMAT_EXTENSION[format];
  return `products/${productId}/${imageId}.${extension}`;
}

/**
 * Comprueba que la clave corresponda exactamente a la imagen esperada.
 * Una clave heredada, con otro formato o manipulada no se considera segura
 * para borrar.
 */
export function isStorageKeyFor(
  storageKey: string,
  productId: string,
  imageId: string,
  format: string | undefined
): boolean {
  if (format === undefined) {
    return false;
  }

  const extension = FORMAT_EXTENSION[format as ImageFormat];

  if (extension === undefined) {
    return false;
  }

  return storageKey === `products/${productId}/${imageId}.${extension}`;
}

const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/;
const SAFE_STORAGE_KEY = /^[A-Za-z0-9._/-]+$/;

function assertSafeSegment(value: string, label: string): void {
  if (
    value === '' ||
    value === '.' ||
    value === '..' ||
    !SAFE_SEGMENT.test(value)
  ) {
    throw new Error(`${label} inválido.`);
  }
}

export function assertSafeStorageKey(storageKey: string): void {
  if (
    storageKey === '' ||
    storageKey.startsWith('/') ||
    storageKey.includes('\\') ||
    storageKey.includes('..') ||
    storageKey.includes('//') ||
    !SAFE_STORAGE_KEY.test(storageKey)
  ) {
    throw new Error('Clave de almacenamiento inválida.');
  }
}

function isEnoent(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    (error as NodeJS.ErrnoException).code === 'ENOENT'
  );
}

/**
 * Almacenamiento local de imágenes bajo `MEDIA_DIR`.
 *
 * - Los nombres de archivo se generan en el servidor (`imageId`), nunca a
 *   partir del nombre enviado por el cliente.
 * - `storageKey` es siempre relativa y se valida contra traversal.
 * - La escritura usa un temporal y un `rename` para no dejar archivos
 *   parcialmente visibles.
 */
export class LocalMediaStorage implements MediaStorage {
  readonly root: string;

  constructor(rootDir: string) {
    this.root = path.resolve(rootDir);
  }

  private resolveKey(storageKey: string): string {
    assertSafeStorageKey(storageKey);

    const resolved = path.resolve(this.root, storageKey);
    const relative = path.relative(this.root, resolved);

    if (
      relative === '' ||
      relative.startsWith('..') ||
      path.isAbsolute(relative)
    ) {
      throw new Error('Clave de almacenamiento fuera de MEDIA_DIR.');
    }

    return resolved;
  }

  async save(input: SaveImageInput): Promise<StoredImageFile> {
    assertSafeSegment(input.productId, 'ID de producto');
    assertSafeSegment(input.imageId, 'ID de imagen');

    const storageKey = storageKeyFor(
      input.productId,
      input.imageId,
      input.format
    );
    const finalPath = this.resolveKey(storageKey);
    const directory = path.dirname(finalPath);
    const temporaryPath = path.join(
      directory,
      `.${path.basename(finalPath)}.${randomUUID()}.tmp`
    );

    await mkdir(directory, { recursive: true });

    try {
      await writeFile(temporaryPath, input.data, { flag: 'wx' });
      await rename(temporaryPath, finalPath);
    } catch (error) {
      await unlink(temporaryPath).catch(() => undefined);
      throw error;
    }

    return {
      storageKey,
      secureUrl: `/media/${storageKey}`
    };
  }

  async delete(storageKey: string): Promise<MediaDeleteResult> {
    const filePath = this.resolveKey(storageKey);

    try {
      await unlink(filePath);
    } catch (error) {
      if (isEnoent(error)) {
        return 'already-absent';
      }

      throw error;
    }

    // Elimina el directorio del producto solo si quedó vacío.
    await rmdir(path.dirname(filePath)).catch(() => undefined);
    return 'deleted';
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      const info = await stat(this.resolveKey(storageKey));
      return info.isFile();
    } catch {
      return false;
    }
  }

  isOwnKey(
    storageKey: string,
    productId: string,
    imageId: string,
    format: string | undefined
  ): boolean {
    return isStorageKeyFor(storageKey, productId, imageId, format);
  }
}
