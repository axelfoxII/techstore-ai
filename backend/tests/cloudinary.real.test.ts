import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import {
  CloudinaryMediaStorage,
  cloudinaryPublicIdFor
} from '../src/services/cloudinary-storage.js';

/**
 * Pruebas REALES contra una cuenta de Cloudinary.
 *
 * Solo se ejecutan si las tres variables están definidas en el entorno. Por
 * defecto el bloque queda omitido, de modo que la suite habitual nunca hace
 * llamadas de red ni necesita credenciales.
 *
 * Uso:
 *   CLOUDINARY_CLOUD_NAME=... CLOUDINARY_API_KEY=... CLOUDINARY_API_SECRET=... \
 *     npx vitest run tests/cloudinary.real.test.ts
 */
const settings =
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
    ? {
        cloudName: env.CLOUDINARY_CLOUD_NAME,
        apiKey: env.CLOUDINARY_API_KEY,
        apiSecret: env.CLOUDINARY_API_SECRET
      }
    : null;

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64'
);

const real = settings === null ? describe.skip : describe;

real('TECHSTORE-CLOUDINARY-01 — integración real con Cloudinary', () => {
  const storage = new CloudinaryMediaStorage(settings ?? {
    cloudName: '',
    apiKey: '',
    apiSecret: ''
  });

  it(
    'sube, verifica y elimina una imagen real sin exponer el API Secret',
    async () => {
      const imageId = `img-${randomUUID()}`;
      const publicId = cloudinaryPublicIdFor('lap-001', imageId);
      let uploaded = false;

      try {
        const stored = await storage.save({
          productId: 'lap-001',
          imageId,
          data: PNG,
          format: 'png'
        });

        uploaded = true;
        expect(stored.publicId).toBe(publicId);
        expect(stored.storageKey).toBe(publicId);
        expect(stored.secureUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);
        expect(stored.secureUrl).not.toContain(settings?.apiSecret ?? '\0');
        expect(storage.isOwnKey(stored.storageKey, 'lap-001', imageId, 'png')).toBe(
          true
        );

        await expect(storage.exists(stored.storageKey)).resolves.toBe(true);
        await expect(storage.delete(stored.storageKey)).resolves.toBe('deleted');
        uploaded = false;
        await expect(storage.exists(stored.storageKey)).resolves.toBe(false);
      } finally {
        if (uploaded && settings !== null) {
          // Limpieza defensiva si una aserción falló tras la subida.
          await storage.delete(publicId).catch(() => undefined);
        }
      }
    },
    60000
  );
});
