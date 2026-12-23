import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../errors.js';
import type {
  MediaDeleteResult,
  MediaStorage,
  SaveImageInput,
  StoredImageFile
} from './media-storage.js';

/**
 * Prefijo remoto de todas las imágenes de TechStore AI. Mantenerlo fijo
 * permite distinguir claves Cloudinary de las claves locales heredadas.
 */
export const CLOUDINARY_ROOT_FOLDER = 'techstore/products';

export interface CloudinarySettings {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface CloudinaryUploadResult {
  public_id?: string;
  secure_url?: string;
  version?: number;
  format?: string;
  width?: number;
  height?: number;
  bytes?: number;
}

/** Superficie mínima del SDK que usa la integración (facilita dobles de prueba). */
export interface CloudinaryApiLike {
  uploader: {
    upload_stream(
      options: Record<string, unknown>,
      callback: (
        error: unknown,
        result?: CloudinaryUploadResult
      ) => void
    ): { end(data: Buffer): void };
    destroy(
      publicId: string,
      options?: Record<string, unknown>
    ): Promise<{ result?: string } | undefined>;
  };
  api: {
    resource(
      publicId: string,
      options?: Record<string, unknown>
    ): Promise<unknown>;
  };
}

export function cloudinaryPublicIdFor(
  productId: string,
  imageId: string
): string {
  return `${CLOUDINARY_ROOT_FOLDER}/${productId}/${imageId}`;
}

export function isCloudinaryStorageKey(storageKey: string): boolean {
  return storageKey.startsWith(`${CLOUDINARY_ROOT_FOLDER}/`);
}

function isNotFound(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  if ((error as { http_code?: unknown }).http_code === 404) {
    return true;
  }

  const nested = (error as { error?: { http_code?: unknown } }).error;
  return nested?.http_code === 404;
}

function upstreamError(action: string): AppError {
  return new AppError(
    502,
    'UPSTREAM_ERROR',
    `No se pudo ${action} en Cloudinary. Inténtelo de nuevo más tarde.`
  );
}

function uploadBuffer(
  api: CloudinaryApiLike,
  data: Buffer,
  options: Record<string, unknown>
): Promise<CloudinaryUploadResult> {
  return new Promise((resolve, reject) => {
    const stream = api.uploader.upload_stream(options, (error, result) => {
      if (error) {
        reject(error);
        return;
      }

      if (!result) {
        reject(upstreamError('interpretar la respuesta de la subida'));
        return;
      }

      resolve(result);
    });

    stream.end(data);
  });
}

/**
 * Almacenamiento remoto sobre Cloudinary.
 *
 * - El `storageKey` persistido es el `public_id` remoto.
 * - El API Secret solo vive en el backend y jamás se devuelve en respuestas.
 * - La validación de contenido (firma, formato, tamaño y dimensiones) ocurre
 *   antes de llegar aquí, en `detectImage`.
 */
export class CloudinaryMediaStorage implements MediaStorage {
  private readonly api: CloudinaryApiLike;

  constructor(settings: CloudinarySettings, api?: CloudinaryApiLike) {
    if (api !== undefined) {
      this.api = api;
      return;
    }

    cloudinary.config({
      cloud_name: settings.cloudName,
      api_key: settings.apiKey,
      api_secret: settings.apiSecret,
      secure: true
    });

    this.api = cloudinary as unknown as CloudinaryApiLike;
  }

  async save(input: SaveImageInput): Promise<StoredImageFile> {
    try {
      const result = await uploadBuffer(this.api, input.data, {
        folder: `${CLOUDINARY_ROOT_FOLDER}/${input.productId}`,
        public_id: input.imageId,
        resource_type: 'image',
        overwrite: false,
        invalidate: true,
        use_filename: false,
        unique_filename: false,
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
      });

      if (!result.public_id || !result.secure_url) {
        throw upstreamError('interpretar la respuesta de la subida');
      }

      return {
        storageKey: result.public_id,
        secureUrl: result.secure_url,
        publicId: result.public_id,
        ...(result.version !== undefined
          ? { resourceVersion: result.version }
          : {})
      };
    } catch (error) {
      throw error instanceof AppError
        ? error
        : upstreamError('subir la imagen');
    }
  }

  async delete(storageKey: string): Promise<MediaDeleteResult> {
    try {
      const result = await this.api.uploader.destroy(storageKey, {
        resource_type: 'image',
        invalidate: true
      });
      const state = result?.result;

      if (state === 'ok') {
        return 'deleted';
      }

      if (state === 'not found') {
        return 'already-absent';
      }

      throw upstreamError('confirmar el borrado de la imagen');
    } catch (error) {
      throw error instanceof AppError
        ? error
        : upstreamError('eliminar la imagen');
    }
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      await this.api.api.resource(storageKey, { resource_type: 'image' });
      return true;
    } catch (error) {
      if (isNotFound(error)) {
        return false;
      }

      throw error instanceof AppError
        ? error
        : upstreamError('consultar la imagen');
    }
  }

  isOwnKey(
    storageKey: string,
    productId: string,
    imageId: string,
    _format: string | undefined
  ): boolean {
    // Cloudinary no usa extensión: la clave canónica es el public_id exacto.
    return storageKey === cloudinaryPublicIdFor(productId, imageId);
  }
}
