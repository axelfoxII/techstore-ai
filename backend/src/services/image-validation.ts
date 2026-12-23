import { createHash } from 'node:crypto';
import { imageSize } from 'image-size';
import { AppError } from '../errors.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 4096;

export type ImageFormat = 'jpeg' | 'png' | 'webp';

export interface DetectedImage {
  format: ImageFormat;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
  sha256: string;
}

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
]);

/**
 * Detecta el formato por los bytes reales del archivo. No se confía en la
 * extensión ni en el `Content-Type` declarados por el cliente.
 */
function detectFormat(buffer: Buffer): ImageFormat | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpeg';
  }

  if (
    buffer.length >= PNG_SIGNATURE.length &&
    buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  ) {
    return 'png';
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

const MIME_BY_FORMAT: Record<ImageFormat, DetectedImage['mimeType']> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};

const EXPECTED_IMAGE_SIZE_TYPE: Record<ImageFormat, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp'
};

/**
 * Valida el contenido real de una imagen y extrae sus metadatos.
 *
 * @throws AppError 400 si el archivo está vacío, supera los límites o no es
 *   un JPEG/PNG/WebP válido.
 */
export function detectImage(buffer: Buffer): DetectedImage {
  if (buffer.length === 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'El archivo de imagen está vacío.'
    );
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'La imagen supera el tamaño máximo de 5 MB.'
    );
  }

  const format = detectFormat(buffer);

  if (!format) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Formato no permitido. Solo se aceptan JPEG, PNG y WebP.'
    );
  }

  let dimensions: ReturnType<typeof imageSize>;

  try {
    dimensions = imageSize(buffer);
  } catch {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'El contenido del archivo no es una imagen válida.'
    );
  }

  if (!dimensions.width || !dimensions.height) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'No se pudieron determinar las dimensiones de la imagen.'
    );
  }

  if (
    dimensions.type !== undefined &&
    dimensions.type !== EXPECTED_IMAGE_SIZE_TYPE[format]
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'El contenido del archivo no coincide con un formato permitido.'
    );
  }

  if (
    dimensions.width > MAX_IMAGE_DIMENSION ||
    dimensions.height > MAX_IMAGE_DIMENSION
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Las dimensiones máximas son ${MAX_IMAGE_DIMENSION} × ${MAX_IMAGE_DIMENSION} píxeles.`
    );
  }

  return {
    format,
    mimeType: MIME_BY_FORMAT[format],
    width: dimensions.width,
    height: dimensions.height,
    sizeBytes: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex')
  };
}
