import type {
  Category,
  ProductWarranty,
  SpecValue
} from './product.model';

/** Proyección comercial de una imagen devuelta por la API. */
export interface ProductImageView {
  imageId: string;
  publicId: string;
  secureUrl?: string;
  format?: string;
  width?: number;
  height?: number;
  isPrimary: boolean;
  position: number;
}

/**
 * Imagen devuelta por los endpoints administrativos de F2.3. Incluye los
 * metadatos internos que el backend sí expone en el ámbito ADMIN.
 */
export interface AdminProductImage extends ProductImageView {
  storageKey?: string;
  sha256?: string;
  sizeBytes?: number;
  mimeType?: string;
  resourceVersion?: number;
}

export interface AdminProduct {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price: number;
  currency: 'USD';
  stock: number;
  description: string;
  keywords: string[];
  specs: Record<string, SpecValue>;
  inStock: boolean;
  imageUrl?: string;
  images?: ProductImageView[];
  warranty?: ProductWarranty;
  /** Metadatos de control administrativo. */
  isDeleted: boolean;
  deletedAt?: string;
  deletedBy?: string;
  /** Estado efímero de la eliminación definitiva (solo productos inactivos). */
  purgeState?: 'purging' | 'failed';
  purgeRequestedAt?: string;
  purgeRequestedBy?: string;
  purgeError?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
  version: number;
}

export interface AdminProductQuery {
  q?: string;
  category?: Category;
  cursor?: string;
  limit?: number;
  includeDeleted?: boolean;
}

/** Alta administrativa: el cliente no declara versión ni campos internos. */
/** Alta administrativa: el backend genera el ID y los campos internos. */
export interface AdminProductCreateInput {
  category: Category;
  name: string;
  brand: string;
  price: number;
  currency: 'USD';
  stock: number;
  description: string;
  keywords: string[];
  specs: Record<string, SpecValue>;
  imageUrl?: string;
  warranty?: ProductWarranty;
}

/**
 * Edición administrativa: `id` y `category` son inmutables. `specs` sí se
 * puede editar y se valida contra la categoría real del producto.
 */
export interface AdminProductUpdateInput {
  expectedVersion: number;
  name?: string;
  brand?: string;
  price?: number;
  stock?: number;
  description?: string;
  keywords?: string[];
  specs?: Record<string, SpecValue>;
  /** `null` elimina la imagen heredada. */
  imageUrl?: string | null;
  /** `null` elimina la garantía; ausente la conserva. */
  warranty?: ProductWarranty | null;
}

export interface ProductListResponse {
  items: AdminProduct[];
  count: number;
  nextCursor?: string;
}

export interface GalleryResponse {
  productId: string;
  count: number;
  images: AdminProductImage[];
}

export interface UploadImageResponse extends GalleryResponse {
  image: AdminProductImage;
}

/** Contrato físico del borrado de imagen (F2.3-R1). */
export type RemovedImageFileResult =
  | { status: 'deleted'; storageKey: string }
  | { status: 'already-absent'; storageKey: string }
  | {
      status: 'preserved';
      reason: 'shared-reference';
      storageKey: string;
      referencingImageIds: string[];
    }
  | { status: 'preserved'; reason: 'invalid-key'; storageKey: string }
  | { status: 'not-applicable'; reason: 'missing-storage-key' }
  | {
      status: 'delete-failed';
      storageKey: string;
      errorCode: string;
      orphanPossible: true;
    };

export interface RemoveImageResponse extends GalleryResponse {
  galleryRemoved: true;
  removedImageId: string;
  file: RemovedImageFileResult;
}

/** Resultado físico de un archivo durante la eliminación definitiva. */
export interface PurgeFileResult {
  imageId: string;
  storageKey?: string;
  status:
    | 'deleted'
    | 'already-absent'
    | 'preserved'
    | 'delete-failed'
    | 'not-applicable';
  reason?: 'shared-reference' | 'invalid-key' | 'missing-storage-key';
  errorCode?: string;
  referencingProductIds?: string[];
}

export interface ProductPurgeResult {
  productId: string;
  purged: boolean;
  state: 'completed' | 'failed';
  files: PurgeFileResult[];
  error?: string;
}

/**
 * Categoría comercial administrable. `uncategorized` («Sin categoría») es un
 * registro reservado: no se renombra, desactiva ni elimina.
 */
export interface AdminCategory {
  id: string;
  name: string;
  isActive: boolean;
  isReserved: boolean;
  productCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategoryListResponse {
  items: AdminCategory[];
  nextCursor?: string;
}

export interface AdminCategoryCreateInput {
  name: string;
}

/** `expectedVersion` evita pisar cambios concurrentes. */
export interface AdminCategoryUpdateInput {
  expectedVersion: number;
  name?: string;
  isActive?: boolean;
}

export interface AdminCategoryProductListResponse {
  items: AdminProduct[];
  count: number;
  nextCursor?: string;
}

/** Asignación comercial resuelta para un producto. */
export interface CatalogProductAssignment {
  productId: string;
  categoryId: string;
  categoryName: string;
  isActive: boolean;
}

export interface CatalogAssignmentsResponse {
  items: CatalogProductAssignment[];
}

export interface AdminUser {
  userId: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'USER';
  status: 'ACTIVE' | 'DISABLED';
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface SessionResponse {
  user: AdminUser;
}

export interface ApiErrorBody {
  status: 'error';
  code: string;
  message: string;
  details?: { path: string; message: string }[];
}

