
import type { Category, WarrantyUnit } from '../models/product.model';

export const PRODUCT_DRAFT_SCHEMA_VERSION = 1 as const;
export const PRODUCT_DRAFT_KEY_PREFIX = 'techstore.admin.productDraft.v1';

export type ProductDraftMode = 'create' | 'edit';

/** Valores serializables del formulario. Nunca incluye archivos binarios. */
export interface ProductDraftForm {
  /** Compatibilidad con borradores antiguos; ya no se solicita manualmente. */
  id?: string;
  category: Category;
  name: string;
  brand: string;
  price: number | null;
  stock: number | null;
  description: string;
  keywords: string;
  imageUrl: string;
  specs: string;
  /** Opcionales para seguir aceptando borradores anteriores. */
  warrantyEnabled?: boolean;
  warrantyDuration?: number | null;
  warrantyUnit?: WarrantyUnit;
}

export interface ProductDraft {
  schemaVersion: typeof PRODUCT_DRAFT_SCHEMA_VERSION;
  mode: ProductDraftMode;
  productId: string | null;
  /** Versión leída del servidor cuando se creó el borrador (solo edición). */
  baseVersion: number | null;
  savedAt: string;
  form: ProductDraftForm;
}

export type DraftLoadResult =
  | { status: 'none' }
  | { status: 'invalid' }
  | { status: 'ok'; draft: ProductDraft };

const CATEGORIES: readonly Category[] = [
  'laptop',
  'monitor',
  'peripheral',
  'component'
];

function resolveStorage(storage?: Storage): Storage | null {
  if (storage !== undefined) {
    return storage;
  }

  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function isForm(value: unknown): value is ProductDraftForm {
  if (!isRecord(value)) {
    return false;
  }

  return (
    (value['id'] === undefined || typeof value['id'] === 'string') &&
    typeof value['category'] === 'string' &&
    CATEGORIES.includes(value['category'] as Category) &&
    typeof value['name'] === 'string' &&
    typeof value['brand'] === 'string' &&
    isNullableNumber(value['price']) &&
    isNullableNumber(value['stock']) &&
    typeof value['description'] === 'string' &&
    typeof value['keywords'] === 'string' &&
    typeof value['imageUrl'] === 'string' &&
    typeof value['specs'] === 'string' &&
    (value['warrantyEnabled'] === undefined ||
      typeof value['warrantyEnabled'] === 'boolean') &&
    (value['warrantyDuration'] === undefined ||
      isNullableNumber(value['warrantyDuration'])) &&
    (value['warrantyUnit'] === undefined ||
      value['warrantyUnit'] === 'months' ||
      value['warrantyUnit'] === 'years')
  );
}

function isDraft(
  value: unknown,
  mode: ProductDraftMode,
  productId: string | null
): value is ProductDraft {
  if (!isRecord(value)) {
    return false;
  }

  return (
    value['schemaVersion'] === PRODUCT_DRAFT_SCHEMA_VERSION &&
    value['mode'] === mode &&
    value['productId'] === productId &&
    (value['baseVersion'] === null ||
      (typeof value['baseVersion'] === 'number' &&
        Number.isInteger(value['baseVersion']) &&
        value['baseVersion'] >= 0)) &&
    typeof value['savedAt'] === 'string' &&
    isForm(value['form'])
  );
}

export class ProductDraftStore {
  constructor(
    private readonly storage?: Storage,
    private readonly now: () => Date = () => new Date()
  ) {}

  key(mode: ProductDraftMode, productId: string | null = null): string {
    return mode === 'edit'
      ? `${PRODUCT_DRAFT_KEY_PREFIX}:edit:${productId ?? 'unknown'}`
      : `${PRODUCT_DRAFT_KEY_PREFIX}:create`;
  }

  load(mode: ProductDraftMode, productId: string | null = null): DraftLoadResult {
    const target = resolveStorage(this.storage);

    if (target === null) {
      return { status: 'none' };
    }

    let raw: string | null;

    try {
      raw = target.getItem(this.key(mode, productId));
    } catch {
      return { status: 'none' };
    }

    if (raw === null) {
      return { status: 'none' };
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      this.clear(mode, productId);
      return { status: 'invalid' };
    }

    if (!isDraft(parsed, mode, productId)) {
      this.clear(mode, productId);
      return { status: 'invalid' };
    }

    return { status: 'ok', draft: parsed };
  }

  save(
    mode: ProductDraftMode,
    form: ProductDraftForm,
    options: { productId?: string | null; baseVersion?: number | null } = {}
  ): boolean {
    const target = resolveStorage(this.storage);

    if (target === null) {
      return false;
    }

    const productId = options.productId ?? null;
    const draft: ProductDraft = {
      schemaVersion: PRODUCT_DRAFT_SCHEMA_VERSION,
      mode,
      productId: mode === 'edit' ? productId : null,
      baseVersion: mode === 'edit' ? options.baseVersion ?? null : null,
      savedAt: this.now().toISOString(),
      form
    };

    try {
      target.setItem(this.key(mode, productId), JSON.stringify(draft));
      return true;
    } catch {
      return false;
    }
  }

  clear(mode: ProductDraftMode, productId: string | null = null): void {
    const target = resolveStorage(this.storage);

    if (target === null) {
      return;
    }

    try {
      target.removeItem(this.key(mode, productId));
    } catch {
      // Sin efecto si el almacenamiento no está disponible.
    }
  }
}
