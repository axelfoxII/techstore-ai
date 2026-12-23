import { Writable } from 'node:stream';
import type {
  CloudinaryApiLike,
  CloudinaryUploadResult
} from '../src/services/cloudinary-storage.js';

export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64'
);

export const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
  'base64'
);

export const WEBP = Buffer.from(
  'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=',
  'base64'
);

export interface FakeCloudinaryOptions {
  uploadError?: unknown;
  uploadResult?: Record<string, unknown> | null;
  destroyError?: unknown;
  destroyResult?: Record<string, unknown> | undefined;
  resourceError?: unknown;
}

class FakeUploadStream extends Writable {
  private readonly chunks: Buffer[] = [];

  constructor(private readonly onFinish: (data: Buffer) => void) {
    super();
  }

  override _write(
    chunk: Buffer,
    _encoding: BufferEncoding,
    callback: (error?: Error | null) => void
  ): void {
    this.chunks.push(Buffer.from(chunk));
    callback();
  }

  override _final(callback: (error?: Error | null) => void): void {
    this.onFinish(Buffer.concat(this.chunks));
    callback();
  }
}

/**
 * Doble en memoria del SDK de Cloudinary. No realiza ninguna llamada de red.
 */
export class FakeCloudinaryApi implements CloudinaryApiLike {
  readonly uploads: Array<{
    options: Record<string, unknown>;
    data: Buffer;
  }> = [];
  readonly destroyed: Array<{
    publicId: string;
    options?: Record<string, unknown>;
  }> = [];
  readonly resources: string[] = [];

  constructor(private readonly options: FakeCloudinaryOptions = {}) {}

  readonly uploader = {
    upload_stream: (
      options: Record<string, unknown>,
      callback: (error: unknown, result?: CloudinaryUploadResult) => void
    ) => {
      return new FakeUploadStream((data) => {
        this.uploads.push({ options, data });

        if (this.options.uploadError !== undefined) {
          callback(this.options.uploadError);
          return;
        }

        // Cloudinary devuelve el `public_id` completo, incluida la carpeta.
        const folder = typeof options.folder === 'string' ? options.folder : '';
        const leaf = String(options.public_id);
        const publicId = folder.length > 0 ? `${folder}/${leaf}` : leaf;
        const result =
          this.options.uploadResult === null
            ? undefined
            : ((this.options.uploadResult ?? {
                public_id: publicId,
                secure_url: `https://res.cloudinary.com/demo/image/upload/v7/${publicId}`,
                version: 7
              }) as CloudinaryUploadResult);

        callback(null, result);
      });
    },
    destroy: async (
      publicId: string,
      options?: Record<string, unknown>
    ): Promise<{ result?: string } | undefined> => {
      this.destroyed.push({ publicId, ...(options ? { options } : {}) });

      if (this.options.destroyError !== undefined) {
        throw this.options.destroyError;
      }

      return (this.options.destroyResult ?? { result: 'ok' }) as {
        result?: string;
      };
    }
  };

  readonly api = {
    resource: async (publicId: string): Promise<unknown> => {
      this.resources.push(publicId);

      if (this.options.resourceError !== undefined) {
        throw this.options.resourceError;
      }

      return { public_id: publicId };
    }
  };
}

export function cloudinaryUrl(publicId: string): string {
  return `https://res.cloudinary.com/demo/image/upload/v7/${publicId}`;
}
