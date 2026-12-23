import {
  PRODUCT_DRAFT_KEY_PREFIX,
  PRODUCT_DRAFT_SCHEMA_VERSION,
  ProductDraftStore,
  type ProductDraftForm
} from './product-draft';

class MemoryStorage implements Storage {
  private readonly data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

const FORM: ProductDraftForm = {
  id: 'lap-901',
  category: 'laptop',
  name: 'Portátil Borrador',
  brand: 'MarcaDemo',
  price: 799,
  stock: 5,
  description: 'Descripción suficientemente larga del producto de prueba.',
  keywords: 'laptop, demo, borrador',
  imageUrl: '',
  specs: '{"cpu":"Ryzen 5"}'
};

describe('ProductDraftStore', () => {
  let storage: MemoryStorage;
  let store: ProductDraftStore;

  beforeEach(() => {
    storage = new MemoryStorage();
    store = new ProductDraftStore(
      storage,
      () => new Date('2026-12-08T10:00:00.000Z')
    );
  });

  it('guarda un borrador de alta con estructura versionada y lo recupera', () => {
    expect(store.save('create', FORM)).toBeTrue();

    const raw = storage.getItem(`${PRODUCT_DRAFT_KEY_PREFIX}:create`);
    expect(raw).not.toBeNull();

    const parsed = JSON.parse(raw as string) as Record<string, unknown>;
    expect(parsed['schemaVersion']).toBe(PRODUCT_DRAFT_SCHEMA_VERSION);
    expect(parsed['mode']).toBe('create');
    expect(parsed['productId']).toBeNull();
    expect(parsed['baseVersion']).toBeNull();
    expect(parsed['savedAt']).toBe('2026-12-08T10:00:00.000Z');
    expect(parsed['form']).toEqual(FORM);

    const loaded = store.load('create');
    expect(loaded.status).toBe('ok');

    if (loaded.status === 'ok') {
      expect(loaded.draft.form).toEqual(FORM);
    }
  });

  it('separa los borradores de edición por producto', () => {
    store.save('edit', FORM, { productId: 'lap-001', baseVersion: 2 });
    store.save('edit', FORM, { productId: 'mon-001', baseVersion: 0 });

    const first = store.load('edit', 'lap-001');
    const second = store.load('edit', 'mon-001');
    const missing = store.load('edit', 'per-001');

    expect(first.status).toBe('ok');
    expect(second.status).toBe('ok');
    expect(missing.status).toBe('none');

    if (first.status === 'ok') {
      expect(first.draft.baseVersion).toBe(2);
    }

    if (second.status === 'ok') {
      expect(second.draft.baseVersion).toBe(0);
    }
  });

  it('descarta un JSON corrupto y lo notifica como incompatible', () => {
    storage.setItem(`${PRODUCT_DRAFT_KEY_PREFIX}:create`, '{no-es-json');

    expect(store.load('create')).toEqual({ status: 'invalid' });
    expect(storage.getItem(`${PRODUCT_DRAFT_KEY_PREFIX}:create`)).toBeNull();
  });

  it('descarta un borrador de otra versión de esquema', () => {
    storage.setItem(
      `${PRODUCT_DRAFT_KEY_PREFIX}:create`,
      JSON.stringify({
        schemaVersion: 99,
        mode: 'create',
        productId: null,
        baseVersion: null,
        savedAt: '2026-12-08T10:00:00.000Z',
        form: FORM
      })
    );

    expect(store.load('create')).toEqual({ status: 'invalid' });
  });

  it('rechaza un borrador que declara otro modo o producto', () => {
    store.save('edit', FORM, { productId: 'lap-001', baseVersion: 1 });

    expect(store.load('create')).toEqual({ status: 'none' });
    expect(store.load('edit', 'lap-002')).toEqual({ status: 'none' });
  });

  it('limpia el borrador al guardar correctamente', () => {
    store.save('edit', FORM, { productId: 'lap-001', baseVersion: 1 });
    store.clear('edit', 'lap-001');

    expect(store.load('edit', 'lap-001')).toEqual({ status: 'none' });
  });

  it('no falla si el almacenamiento no está disponible', () => {
    const failing: Storage = {
      length: 0,
      clear: () => undefined,
      getItem: () => {
        throw new Error('bloqueado');
      },
      key: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new Error('sin cuota');
      }
    };

    const safeStore = new ProductDraftStore(failing);

    expect(safeStore.load('create')).toEqual({ status: 'none' });
    expect(safeStore.save('create', FORM)).toBeFalse();
    expect(() => safeStore.clear('create')).not.toThrow();
  });
});
