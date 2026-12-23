import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../src/errors.js';
import {
  CLOUDINARY_ROOT_FOLDER,
  CloudinaryMediaStorage,
  cloudinaryPublicIdFor,
  isCloudinaryStorageKey
} from '../src/services/cloudinary-storage.js';
import {
  CompositeMediaStorage,
  cloudinarySettingsFromEnv,
  createDefaultMediaStorage
} from '../src/services/image-storage.factory.js';
import { LocalMediaStorage } from '../src/services/media-storage.js';
import { FakeCloudinaryApi, PNG } from './cloudinary-fake.js';

const SETTINGS = {
  cloudName: 'demo-cloud',
  apiKey: 'demo-key',
  apiSecret: 'demo-secret'
};

const temporaryDirectories: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

function isUpstreamError(error: unknown): boolean {
  return (
    error instanceof AppError &&
    error.statusCode === 502 &&
    error.code === 'UPSTREAM_ERROR'
  );
}

describe('TECHSTORE-CLOUDINARY-01 — CloudinaryMediaStorage', () => {
  it('configura el SDK oficial con las credenciales del backend', () => {
    const config = vi.spyOn(cloudinary, 'config');

    new CloudinaryMediaStorage(SETTINGS);

    expect(config).toHaveBeenCalledTimes(1);
    expect(config).toHaveBeenCalledWith({
      cloud_name: 'demo-cloud',
      api_key: 'demo-key',
      api_secret: 'demo-secret',
      secure: true
    });
  });

  it('sube la imagen con folder y public_id canónicos', async () => {
    const api = new FakeCloudinaryApi();
    const storage = new CloudinaryMediaStorage(SETTINGS, api);

    const stored = await storage.save({
      productId: 'lap-001',
      imageId: 'img-abc',
      data: PNG,
      format: 'png'
    });

    expect(api.uploads).toHaveLength(1);
    expect(api.uploads[0]?.data).toEqual(PNG);
    expect(api.uploads[0]?.options).toMatchObject({
      folder: `${CLOUDINARY_ROOT_FOLDER}/lap-001`,
      public_id: 'img-abc',
      resource_type: 'image',
      overwrite: false,
      invalidate: true
    });
    expect(stored).toEqual({
      storageKey: cloudinaryPublicIdFor('lap-001', 'img-abc'),
      secureUrl:
        'https://res.cloudinary.com/demo/image/upload/v7/techstore/products/lap-001/img-abc',
      publicId: cloudinaryPublicIdFor('lap-001', 'img-abc'),
      resourceVersion: 7
    });
  });

  it('rechaza una respuesta de subida incompleta', async () => {
    const api = new FakeCloudinaryApi({
      uploadResult: { public_id: cloudinaryPublicIdFor('lap-001', 'img-1') }
    });
    const storage = new CloudinaryMediaStorage(SETTINGS, api);

    await expect(
      storage.save({
        productId: 'lap-001',
        imageId: 'img-1',
        data: PNG,
        format: 'png'
      })
    ).rejects.toSatisfy(isUpstreamError);
  });

  it('convierte fallos de red de subida en 502', async () => {
    const api = new FakeCloudinaryApi({
      uploadError: new Error('ECONNRESET')
    });
    const storage = new CloudinaryMediaStorage(SETTINGS, api);

    await expect(
      storage.save({
        productId: 'lap-001',
        imageId: 'img-1',
        data: PNG,
        format: 'png'
      })
    ).rejects.toSatisfy(isUpstreamError);
  });

  it('mapea ok a deleted y not found a already-absent', async () => {
    const ok = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi({ destroyResult: { result: 'ok' } })
    );
    const missing = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi({ destroyResult: { result: 'not found' } })
    );

    await expect(
      ok.delete(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).resolves.toBe('deleted');
    await expect(
      missing.delete(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).resolves.toBe('already-absent');
  });

  it('rechaza un estado de borrado desconocido y los fallos de red', async () => {
    const unknown = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi({ destroyResult: { result: 'pending' } })
    );
    const failing = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi({ destroyError: new Error('timeout') })
    );

    await expect(
      unknown.delete(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).rejects.toSatisfy(isUpstreamError);
    await expect(
      failing.delete(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).rejects.toSatisfy(isUpstreamError);
  });

  it('consulta existencia y distingue 404 de fallo de red', async () => {
    const present = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi()
    );
    const absent = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi({ resourceError: { http_code: 404 } })
    );
    const failing = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi({ resourceError: new Error('503') })
    );

    await expect(
      present.exists(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).resolves.toBe(true);
    await expect(
      absent.exists(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).resolves.toBe(false);
    await expect(
      failing.exists(cloudinaryPublicIdFor('lap-001', 'img-1'))
    ).rejects.toSatisfy(isUpstreamError);
  });

  it('solo reconoce la clave canónica del producto e imagen', () => {
    const storage = new CloudinaryMediaStorage(
      SETTINGS,
      new FakeCloudinaryApi()
    );
    const key = cloudinaryPublicIdFor('lap-001', 'img-1');

    expect(storage.isOwnKey(key, 'lap-001', 'img-1', 'png')).toBe(true);
    expect(storage.isOwnKey(key, 'lap-001', 'img-2', 'png')).toBe(false);
    expect(storage.isOwnKey(key, 'lap-002', 'img-1', 'png')).toBe(false);
    expect(
      storage.isOwnKey('products/lap-001/img-1.png', 'lap-001', 'img-1', 'png')
    ).toBe(false);
    expect(isCloudinaryStorageKey(key)).toBe(true);
    expect(isCloudinaryStorageKey('products/lap-001/img-1.png')).toBe(false);
  });
});

describe('TECHSTORE-CLOUDINARY-01 — configuración y enrutado', () => {
  it('exige las tres credenciales para activar Cloudinary', () => {
    expect(cloudinarySettingsFromEnv({})).toBeNull();
    expect(
      cloudinarySettingsFromEnv({
        CLOUDINARY_CLOUD_NAME: 'demo',
        CLOUDINARY_API_KEY: 'key'
      })
    ).toBeNull();
    expect(
      cloudinarySettingsFromEnv({
        CLOUDINARY_CLOUD_NAME: 'demo',
        CLOUDINARY_API_KEY: 'key',
        CLOUDINARY_API_SECRET: 'secret'
      })
    ).toEqual({ cloudName: 'demo', apiKey: 'key', apiSecret: 'secret' });
  });

  it('sin credenciales mantiene el almacenamiento local', () => {
    const storage = createDefaultMediaStorage(null, process.cwd());
    expect(storage).toBeInstanceOf(LocalMediaStorage);
    expect(storage.root).toBeDefined();
  });

  it('enruta claves locales y Cloudinary al proveedor correcto', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'cloudinary-factory-'));
    temporaryDirectories.push(directory);

    const local = new LocalMediaStorage(directory);
    const api = new FakeCloudinaryApi();
    const cloudinary = new CloudinaryMediaStorage(SETTINGS, api);
    const composite = new CompositeMediaStorage(local, cloudinary);

    expect(composite.root).toBe(local.root);

    const stored = await composite.save({
      productId: 'lap-001',
      imageId: 'img-1',
      data: PNG,
      format: 'png'
    });
    expect(stored.publicId).toBe(cloudinaryPublicIdFor('lap-001', 'img-1'));
    expect(stored.storageKey).toBe(
      cloudinaryPublicIdFor('lap-001', 'img-1')
    );
    expect(api.uploads).toHaveLength(1);

    // Una clave local heredada se resuelve contra el almacenamiento local.
    const localStored = await local.save({
      productId: 'lap-002',
      imageId: 'img-legacy',
      data: PNG,
      format: 'png'
    });
    expect(await composite.exists(localStored.storageKey)).toBe(true);
    // Una clave con el prefijo Cloudinary se consulta contra el proveedor remoto.
    await composite.exists('techstore/products/lap-001/inexistente');
    expect(api.resources).toContain('techstore/products/lap-001/inexistente');

    expect(
      composite.isOwnKey(localStored.storageKey, 'lap-002', 'img-legacy', 'png')
    ).toBe(true);
    expect(
      composite.isOwnKey(stored.storageKey, 'lap-001', 'img-1', 'png')
    ).toBe(true);
  });
});
