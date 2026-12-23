import {
  REMEMBERED_EMAIL_KEY,
  clearRememberedEmail,
  readRememberedEmail,
  saveRememberedEmail
} from './admin-preferences';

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

describe('admin-preferences', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('guarda únicamente el correo cuando se marca «Recuérdame»', () => {
    saveRememberedEmail('  admin@techstore.test  ', storage);

    expect(storage.getItem(REMEMBERED_EMAIL_KEY)).toBe('admin@techstore.test');
    expect(readRememberedEmail(storage)).toBe('admin@techstore.test');
  });

  it('elimina el correo cuando se desmarca la preferencia', () => {
    saveRememberedEmail('admin@techstore.test', storage);
    clearRememberedEmail(storage);

    expect(storage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull();
    expect(readRememberedEmail(storage)).toBeNull();
  });

  it('no escribe nada si el correo está vacío', () => {
    saveRememberedEmail('   ', storage);

    expect(storage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull();
  });

  it('tolera un almacenamiento bloqueado sin romper el login', () => {
    const failing: Storage = {
      length: 0,
      clear: () => undefined,
      getItem: () => {
        throw new Error('bloqueado');
      },
      key: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new Error('bloqueado');
      }
    };

    expect(readRememberedEmail(failing)).toBeNull();
    expect(() => saveRememberedEmail('admin@techstore.test', failing)).not.toThrow();
    expect(() => clearRememberedEmail(failing)).not.toThrow();
  });
});
