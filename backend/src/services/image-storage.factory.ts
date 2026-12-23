import { env, MEDIA_ROOT } from '../config/env.js';
import {
  CloudinaryMediaStorage,
  isCloudinaryStorageKey,
  type CloudinarySettings
} from './cloudinary-storage.js';
import {
  LocalMediaStorage,
  type MediaDeleteResult,
  type MediaStorage,
  type SaveImageInput,
  type StoredImageFile
} from './media-storage.js';

/**
 * Lee la configuración de Cloudinary. Devuelve `null` si falta cualquiera de
 * las tres variables, de modo que el entorno local siga usando disco.
 */
export function cloudinarySettingsFromEnv(
  source: {
    CLOUDINARY_CLOUD_NAME?: string | undefined;
    CLOUDINARY_API_KEY?: string | undefined;
    CLOUDINARY_API_SECRET?: string | undefined;
  } = env
): CloudinarySettings | null {
  const cloudName = source.CLOUDINARY_CLOUD_NAME;
  const apiKey = source.CLOUDINARY_API_KEY;
  const apiSecret = source.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return { cloudName, apiKey, apiSecret };
}

/**
 * Enruta cada operación al proveedor que posee la clave. Esto permite que las
 * imágenes locales heredadas sigan leyéndose y borrándose sin migraciones
 * destructivas mientras las nuevas se almacenan en Cloudinary.
 */
export class CompositeMediaStorage implements MediaStorage {
  constructor(
    private readonly local: LocalMediaStorage,
    private readonly cloudinary?: CloudinaryMediaStorage
  ) {}

  get root(): string {
    // El backend debe seguir sirviendo `/media` para las imágenes heredadas.
    return this.local.root;
  }

  private target(storageKey: string): MediaStorage | null {
    if (isCloudinaryStorageKey(storageKey)) {
      return this.cloudinary ?? null;
    }

    return this.local;
  }

  async save(input: SaveImageInput): Promise<StoredImageFile> {
    return this.cloudinary !== undefined
      ? this.cloudinary.save(input)
      : this.local.save(input);
  }

  async delete(storageKey: string): Promise<MediaDeleteResult> {
    const target = this.target(storageKey);
    return target !== null ? target.delete(storageKey) : 'already-absent';
  }

  async exists(storageKey: string): Promise<boolean> {
    const target = this.target(storageKey);
    return target !== null ? target.exists(storageKey) : false;
  }

  isOwnKey(
    storageKey: string,
    productId: string,
    imageId: string,
    format: string | undefined
  ): boolean {
    const target = this.target(storageKey);
    return target !== null
      ? target.isOwnKey(storageKey, productId, imageId, format)
      : false;
  }
}

/**
 * Proveedor por defecto del backend:
 * - Con las tres variables Cloudinary presentes, escribe en Cloudinary y
 *   conserva el acceso local a imágenes heredadas.
 * - Sin credenciales, mantiene exactamente el comportamiento local de F2.3.
 */
export function createDefaultMediaStorage(
  settings: CloudinarySettings | null = cloudinarySettingsFromEnv(),
  localRoot: string = MEDIA_ROOT
): MediaStorage {
  const local = new LocalMediaStorage(localRoot);

  if (settings === null) {
    return local;
  }

  return new CompositeMediaStorage(
    local,
    new CloudinaryMediaStorage(settings)
  );
}
