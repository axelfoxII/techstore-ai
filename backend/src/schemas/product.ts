import { z } from 'zod';

export const categorySchema = z.enum([
  'laptop',
  'monitor',
  'peripheral',
  'component'
]);

export const productIdSchema = z
  .string()
  .regex(
    /^(lap|mon|per|com)-(?:\d{3}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/,
    'ID de producto inválido'
  );

const laptopSpecsSchema = z
  .object({
    cpu: z.string().min(3).max(40),
    ramGb: z.number().int().positive(),
    storageGb: z.number().int().positive(),
    storageType: z.enum(['SSD', 'HDD', 'eMMC']),
    screenInches: z.number().positive().min(11).max(18),
    resolution: z.string().regex(/^\d+x\d+$/),
    gpu: z.string().min(3).max(40),
    os: z.enum([
      'Windows 11',
      'Windows 11 Home',
      'Windows 10',
      'macOS',
      'Linux',
      'Sin sistema'
    ]),
    weightKg: z.number().positive().min(0.5).max(4)
  })
  .strict();

const monitorSpecsSchema = z
  .object({
    screenInches: z.number().positive().min(19).max(49),
    resolution: z.string().regex(/^\d+x\d+$/),
    panel: z.enum(['IPS', 'VA', 'OLED', 'TN']),
    refreshHz: z.number().int().min(60).max(360),
    responseMs: z.number().positive().min(0.5).max(20),
    aspectRatio: z.enum(['16:9', '21:9', '16:10']),
    ports: z
      .array(z.enum(['HDMI', 'DisplayPort', 'USB-C', 'USB-A', 'VGA']))
      .min(1)
      .max(6),
    curved: z.boolean(),
    speakers: z.boolean()
  })
  .strict();

const peripheralSpecsSchema = z
  .object({
    kind: z.enum(['keyboard', 'mouse', 'headset']),
    connectivity: z.enum([
      'USB',
      'USB-C',
      'Bluetooth',
      'Wireless 2.4GHz',
      '3.5mm'
    ]),
    rgb: z.boolean(),
    batteryHours: z.number().int().min(1).max(300).optional(),
    layout: z.enum(['60%', '75%', 'TKL', 'Full']).optional(),
    dpi: z.number().int().min(800).max(32000).optional(),
    microphone: z.boolean().optional()
  })
  .strict();

const componentSpecsSchema = z
  .object({
    kind: z.enum(['ssd', 'ram']),
    capacityGb: z.number().int().positive(),
    interface: z.enum([
      'NVMe PCIe 3.0',
      'NVMe PCIe 4.0',
      'SATA',
      'DDR4',
      'DDR5'
    ]),
    formFactor: z.enum(['M.2 2280', '2.5"', 'DIMM', 'SO-DIMM']),
    readMbps: z.number().int().positive().optional(),
    writeMbps: z.number().int().positive().optional(),
    speedMhz: z.number().int().positive().optional()
  })
  .strict();

/** Esquema de especificaciones que corresponde a cada categoría. */
export const productSpecsSchemaByCategory = {
  laptop: laptopSpecsSchema,
  monitor: monitorSpecsSchema,
  peripheral: peripheralSpecsSchema,
  component: componentSpecsSchema
} as const;

export const productSpecsUnionSchema = z.union([
  laptopSpecsSchema,
  monitorSpecsSchema,
  peripheralSpecsSchema,
  componentSpecsSchema
]);

export type SpecCategory = keyof typeof productSpecsSchemaByCategory;

/** Valida `specs` contra la categoría real del producto. */
export function specsSchemaForCategory(category: SpecCategory) {
  return productSpecsSchemaByCategory[category];
}

export const imageIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9_-]+$/, 'ID de imagen inválido');

/**
 * `secureUrl` admite las URLs absolutas heredadas (p. ej. Cloudinary) y las
 * rutas relativas nuevas servidas por el backend desde `/media/`.
 */
const mediaUrlSchema = z
  .string()
  .max(1000)
  .refine((value) => {
    if (/^https?:\/\/[^\s]+$/i.test(value)) {
      return true;
    }

    if (!value.startsWith('/media/')) {
      return false;
    }

    if (value.includes('..') || value.includes('\\')) {
      return false;
    }

    return /^\/media\/[A-Za-z0-9._/-]+$/.test(value);
  }, 'URL de imagen inválida');

/**
 * Clave relativa dentro de `MEDIA_DIR`. Nunca contiene rutas absolutas ni
 * segmentos de traversal, por lo que no expone la ruta física del sistema.
 */
const storageKeySchema = z
  .string()
  .min(1)
  .max(300)
  .refine((value) => {
    if (
      value.startsWith('/') ||
      value.includes('\\') ||
      value.includes('..') ||
      value.includes('//')
    ) {
      return false;
    }

    return /^[A-Za-z0-9._/-]+$/.test(value);
  }, 'Clave de almacenamiento inválida');

export const productImageSchema = z
  .object({
    imageId: imageIdSchema,
    publicId: z.string().min(1).max(300),
    secureUrl: mediaUrlSchema.optional(),
    format: z.string().min(1).max(10).optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    bytes: z.number().int().positive().optional(),
    resourceVersion: z.number().int().positive().optional(),
    /** Metadatos de almacenamiento local (F2.3). */
    storageKey: storageKeySchema.optional(),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
    sizeBytes: z.number().int().positive().optional(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    isPrimary: z.boolean(),
    position: z.number().int().min(0).max(7)
  })
  .strict();

export type ProductImage = z.infer<typeof productImageSchema>;

/**
 * Proyección comercial de una imagen: no expone metadatos internos de
 * almacenamiento (`storageKey`, `sha256`, `sizeBytes`, `mimeType`).
 */
export const productImageViewSchema = z
  .object({
    imageId: imageIdSchema,
    publicId: z.string().min(1).max(300),
    secureUrl: mediaUrlSchema.optional(),
    format: z.string().min(1).max(10).optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    isPrimary: z.boolean(),
    position: z.number().int().min(0).max(7)
  })
  .strict();

export type ProductImageView = z.infer<typeof productImageViewSchema>;

export function toProductImageView(image: ProductImage): ProductImageView {
  return {
    imageId: image.imageId,
    publicId: image.publicId,
    ...(image.secureUrl !== undefined ? { secureUrl: image.secureUrl } : {}),
    ...(image.format !== undefined ? { format: image.format } : {}),
    ...(image.width !== undefined ? { width: image.width } : {}),
    ...(image.height !== undefined ? { height: image.height } : {}),
    isPrimary: image.isPrimary,
    position: image.position
  };
}

/** Unidad de duración de garantía opcional de un producto. */
export const warrantyUnitSchema = z.enum(['months', 'years']);

export const productWarrantySchema = z
  .object({
    duration: z.number().int().positive(),
    unit: warrantyUnitSchema
  })
  .strict();

export type WarrantyUnit = z.infer<typeof warrantyUnitSchema>;
export type ProductWarranty = z.infer<typeof productWarrantySchema>;

/** Normaliza la duración almacenada a meses para comparar criterios. */
export function warrantyDurationMonths(
  warranty: ProductWarranty | undefined
): number | undefined {
  if (warranty === undefined) {
    return undefined;
  }

  return warranty.unit === 'years' ? warranty.duration * 12 : warranty.duration;
}

const productCommercialBaseShape = {
  id: productIdSchema,
  name: z.string().min(3).max(80),
  brand: z.string().min(2).max(40),
  price: z.number().positive().max(100000),
  currency: z.literal('USD'),
  stock: z.number().int().min(0).max(100000),
  description: z.string().min(20).max(300),
  keywords: z.array(z.string().min(2).max(40)).min(3).max(10),
  imageUrl: z.string().max(500).optional(),
  images: z.array(productImageSchema).max(8).optional(),
  warranty: productWarrantySchema.optional()
};

// Campos administrativos opcionales para no romper los 24 productos existentes.
const productAdminBaseShape = {
  isDeleted: z.boolean().optional(),
  deletedAt: z.string().datetime().optional(),
  deletedBy: z.string().min(1).max(80).optional(),
  /**
   * Estado efímero de la purga definitiva. No es un estado comercial: solo
   * existe mientras se elimina un producto inactivo o tras un fallo parcial
   * que requiere reintento.
   */
  purgeState: z.enum(['purging', 'failed']).optional(),
  purgeRequestedAt: z.string().datetime().optional(),
  purgeRequestedBy: z.string().min(1).max(80).optional(),
  purgeError: z.string().max(300).optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  createdBy: z.string().min(1).max(80).optional(),
  updatedBy: z.string().min(1).max(80).optional(),
  version: z.number().int().nonnegative().optional()
};

const productBaseShape = {
  ...productCommercialBaseShape,
  ...productAdminBaseShape
};

export const productSchema = z.discriminatedUnion('category', [
  z
    .object({
      ...productBaseShape,
      category: z.literal('laptop'),
      specs: laptopSpecsSchema
    })
    .strict(),
  z
    .object({
      ...productBaseShape,
      category: z.literal('monitor'),
      specs: monitorSpecsSchema
    })
    .strict(),
  z
    .object({
      ...productBaseShape,
      category: z.literal('peripheral'),
      specs: peripheralSpecsSchema
    })
    .strict(),
  z
    .object({
      ...productBaseShape,
      category: z.literal('component'),
      specs: componentSpecsSchema
    })
    .strict()
]);

export type Product = z.infer<typeof productSchema>;
export type Category = z.infer<typeof categorySchema>;
export type ProductSpecs = Product['specs'];

const productViewBaseShape = {
  ...productCommercialBaseShape,
  images: z.array(productImageViewSchema).max(8).optional()
};

export const productViewSchema = z.discriminatedUnion('category', [
  z
    .object({
      ...productViewBaseShape,
      category: z.literal('laptop'),
      specs: laptopSpecsSchema,
      inStock: z.boolean()
    })
    .strict(),
  z
    .object({
      ...productViewBaseShape,
      category: z.literal('monitor'),
      specs: monitorSpecsSchema,
      inStock: z.boolean()
    })
    .strict(),
  z
    .object({
      ...productViewBaseShape,
      category: z.literal('peripheral'),
      specs: peripheralSpecsSchema,
      inStock: z.boolean()
    })
    .strict(),
  z
    .object({
      ...productViewBaseShape,
      category: z.literal('component'),
      specs: componentSpecsSchema,
      inStock: z.boolean()
    })
    .strict()
]);

export type ProductView = z.infer<typeof productViewSchema>;

export function isProductDeleted(product: Pick<Product, 'isDeleted'>): boolean {
  return product.isDeleted === true;
}

/**
 * Proyección comercial explícita. Nunca se hace spread del producto almacenado:
 * los campos administrativos (isDeleted, deletedBy, version, timestamps, etc.)
 * no deben llegar al catálogo público ni al chat.
 */
export function toProductView(product: Product): ProductView {
  const {
    id,
    name,
    brand,
    category,
    price,
    currency,
    stock,
    description,
    keywords,
    specs,
    images,
    imageUrl,
    warranty
  } = product;

  const commercial = {
    id,
    name,
    brand,
    category,
    price,
    currency,
    stock,
    description,
    keywords,
    specs,
    ...(images && images.length > 0
      ? { images: images.map(toProductImageView) }
      : imageUrl !== undefined
        ? { imageUrl }
        : {}),
    ...(warranty !== undefined ? { warranty } : {}),
    inStock: stock > 0
  };

  return productViewSchema.parse(commercial);
}

const booleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

// Contrato de filtros compartido por la API HTTP y la herramienta search_products.
// La herramienta usa las variantes "sin coerce" (recibe números JSON); la API
// usa las variantes "query" (recibe strings de query string).
export const queryTextSchema = z.string().trim().min(1).max(80);
export const cpuFilterSchema = z.string().trim().min(2).max(40);
export const ramGbFilterSchema = z.number().int().min(4).max(128);
export const screenInchesFilterSchema = z.number().min(8).max(60);
export const priceFilterSchema = z.number().min(0).max(100000);

const ramGbQuerySchema = z.coerce.number().int().min(4).max(128);
const screenInchesQuerySchema = z.coerce.number().min(8).max(60);
const priceQuerySchema = z.coerce.number().min(0).max(100000);

export const productFiltersSchema = z
  .object({
    category: categorySchema.optional(),
    minPrice: priceQuerySchema.optional(),
    maxPrice: priceQuerySchema.optional(),
    inStockOnly: booleanQuerySchema.optional(),
    q: queryTextSchema.optional(),
    cpu: cpuFilterSchema.optional(),
    // `ramGb` es igualdad exacta (compatibilidad). `minRamGb`/`maxRamGb`
    // expresan mínimos y máximos inclusivos.
    ramGb: ramGbQuerySchema.optional(),
    minRamGb: ramGbQuerySchema.optional(),
    maxRamGb: ramGbQuerySchema.optional(),
    screenInches: screenInchesQuerySchema.optional(),
    curved: booleanQuerySchema.optional(),
    /** Solo agotados. Complementario a `inStockOnly`. */
    outOfStockOnly: booleanQuerySchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: z.string().max(1000).optional()
  })
  .strict()
  .refine(
    (value) => !(value.inStockOnly === true && value.outOfStockOnly === true),
    {
      message: 'inStockOnly y outOfStockOnly no pueden combinarse',
      path: ['outOfStockOnly']
    }
  )
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    { message: 'minPrice no puede ser mayor que maxPrice', path: ['minPrice'] }
  )
  .refine(
    (value) =>
      value.minRamGb === undefined ||
      value.maxRamGb === undefined ||
      value.minRamGb <= value.maxRamGb,
    {
      message: 'minRamGb no puede ser mayor que maxRamGb',
      path: ['minRamGb']
    }
  );

export type ProductFilters = z.infer<typeof productFiltersSchema>;

// ---------------------------------------------------------------------------
// TECHSTORE-ADMIN-02 — contratos administrativos de productos.
//
// El cliente nunca declara campos de control (version, isDeleted, timestamps,
// autoría, searchText ni images): `create` y `update` son estrictos y solo
// aceptan atributos comerciales. La galería sigue perteneciendo a F2.3.
// ---------------------------------------------------------------------------

/** Campos comerciales que el ADMIN puede fijar al crear un producto. */
const productCreateBaseShape = {
  name: z.string().min(3).max(80),
  brand: z.string().min(2).max(40),
  price: z.number().positive().max(100000),
  currency: z.literal('USD').default('USD'),
  stock: z.number().int().min(0).max(100000),
  description: z.string().min(20).max(300),
  keywords: z.array(z.string().min(2).max(40)).min(3).max(10),
  imageUrl: z.string().max(500).optional(),
  warranty: productWarrantySchema.optional()
};

export const productCreateSchema = z.discriminatedUnion('category', [
  z
    .object({
      ...productCreateBaseShape,
      category: z.literal('laptop'),
      specs: laptopSpecsSchema
    })
    .strict(),
  z
    .object({
      ...productCreateBaseShape,
      category: z.literal('monitor'),
      specs: monitorSpecsSchema
    })
    .strict(),
  z
    .object({
      ...productCreateBaseShape,
      category: z.literal('peripheral'),
      specs: peripheralSpecsSchema
    })
    .strict(),
  z
    .object({
      ...productCreateBaseShape,
      category: z.literal('component'),
      specs: componentSpecsSchema
    })
    .strict()
]);

export type ProductCreateInput = z.input<typeof productCreateSchema>;

/**
 * Edición de atributos comerciales.
 *
 * - `id` es inmutable.
 * - `category` se acepta solo para devolver un error de negocio explícito: el
 *   identificador codifica la categoría (`lap|mon|per|com`) y cambiarla
 *   rompería esa coherencia.
 * - `specs` es editable y se valida contra la categoría real del producto en
 *   `AdminProductService` (el esquema aquí solo comprueba la forma general).
 */
export const productUpdateSchema = z
  .object({
    expectedVersion: z.number().int().min(0),
    category: categorySchema.optional(),
    specs: productSpecsUnionSchema.optional(),
    name: z.string().min(3).max(80).optional(),
    brand: z.string().min(2).max(40).optional(),
    price: z.number().positive().max(100000).optional(),
    stock: z.number().int().min(0).max(100000).optional(),
    description: z.string().min(20).max(300).optional(),
    keywords: z.array(z.string().min(2).max(40)).min(3).max(10).optional(),
    /** `null` elimina la imagen heredada; ausente la deja intacta. */
    imageUrl: z.string().max(500).nullable().optional(),
    /** `null` elimina la garantía; ausente la conserva. */
    warranty: productWarrantySchema.nullable().optional()
  })
  .strict()
  .refine(
    (value) => Object.keys(value).some((key) => key !== 'expectedVersion'),
    {
      message: 'Indique al menos un campo a modificar.',
      path: ['expectedVersion']
    }
  );

export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;

/** La baja lógica exige la versión observada para no pisar cambios ajenos. */
export const productDeleteSchema = z
  .object({
    expectedVersion: z.number().int().min(0)
  })
  .strict();

export type ProductDeleteInput = z.infer<typeof productDeleteSchema>;

/** Reactivación de un producto inactivo (soft delete reversible). */
export const productReactivateSchema = z
  .object({
    expectedVersion: z.number().int().min(0)
  })
  .strict();

export type ProductReactivateInput = z.infer<typeof productReactivateSchema>;

/**
 * Eliminación definitiva. Solo se admite sobre productos inactivos y exige
 * escribir el identificador exacto como confirmación fuerte.
 */
export const productPurgeSchema = z
  .object({
    expectedVersion: z.number().int().min(0),
    confirmation: z.string().trim().min(1).max(120)
  })
  .strict();

export type ProductPurgeInput = z.infer<typeof productPurgeSchema>;

/** Resultado físico de un archivo durante la purga definitiva. */
export interface ProductPurgeFileResult {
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
  files: ProductPurgeFileResult[];
  error?: string;
}

export const adminProductFiltersSchema = z
  .object({
    q: queryTextSchema.optional(),
    category: categorySchema.optional(),
    minPrice: priceQuerySchema.optional(),
    maxPrice: priceQuerySchema.optional(),
    /** Por defecto el listado administrativo oculta los dados de baja. */
    includeDeleted: booleanQuerySchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: z.string().max(1000).optional()
  })
  .strict()
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    { message: 'minPrice no puede ser mayor que maxPrice', path: ['minPrice'] }
  );

export type AdminProductFilters = z.infer<typeof adminProductFiltersSchema>;

const adminProductViewBaseShape = {
  ...productCommercialBaseShape,
  isDeleted: z.boolean(),
  deletedAt: z.string().datetime().optional(),
  deletedBy: z.string().min(1).max(80).optional(),
  purgeState: z.enum(['purging', 'failed']).optional(),
  purgeRequestedAt: z.string().datetime().optional(),
  purgeRequestedBy: z.string().min(1).max(80).optional(),
  purgeError: z.string().max(300).optional(),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
  createdBy: z.string().min(1).max(80).optional(),
  updatedBy: z.string().min(1).max(80).optional(),
  version: z.number().int().nonnegative()
};

/**
 * Proyección administrativa: incluye los metadatos de control necesarios para
 * la concurrencia optimista y la galería interna. Nunca es la respuesta del
 * catálogo público.
 */
export const adminProductViewSchema = z.discriminatedUnion('category', [
  z
    .object({
      ...adminProductViewBaseShape,
      category: z.literal('laptop'),
      specs: laptopSpecsSchema,
      inStock: z.boolean()
    })
    .strict(),
  z
    .object({
      ...adminProductViewBaseShape,
      category: z.literal('monitor'),
      specs: monitorSpecsSchema,
      inStock: z.boolean()
    })
    .strict(),
  z
    .object({
      ...adminProductViewBaseShape,
      category: z.literal('peripheral'),
      specs: peripheralSpecsSchema,
      inStock: z.boolean()
    })
    .strict(),
  z
    .object({
      ...adminProductViewBaseShape,
      category: z.literal('component'),
      specs: componentSpecsSchema,
      inStock: z.boolean()
    })
    .strict()
]);

export type AdminProductView = z.infer<typeof adminProductViewSchema>;

export function toAdminProductView(product: Product): AdminProductView {
  const {
    id,
    name,
    brand,
    category,
    price,
    currency,
    stock,
    description,
    keywords,
    specs,
    images,
    imageUrl,
    warranty,
    isDeleted,
    deletedAt,
    deletedBy,
    purgeState,
    purgeRequestedAt,
    purgeRequestedBy,
    purgeError,
    createdAt,
    updatedAt,
    createdBy,
    updatedBy,
    version
  } = product;

  const projection = {
    id,
    name,
    brand,
    category,
    price,
    currency,
    stock,
    description,
    keywords,
    specs,
    ...(images && images.length > 0 ? { images } : {}),
    ...(imageUrl !== undefined ? { imageUrl } : {}),
    ...(warranty !== undefined ? { warranty } : {}),
    isDeleted: isDeleted ?? false,
    ...(deletedAt !== undefined ? { deletedAt } : {}),
    ...(deletedBy !== undefined ? { deletedBy } : {}),
    ...(purgeState !== undefined ? { purgeState } : {}),
    ...(purgeRequestedAt !== undefined ? { purgeRequestedAt } : {}),
    ...(purgeRequestedBy !== undefined ? { purgeRequestedBy } : {}),
    ...(purgeError !== undefined ? { purgeError } : {}),
    ...(createdAt !== undefined ? { createdAt } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    ...(createdBy !== undefined ? { createdBy } : {}),
    ...(updatedBy !== undefined ? { updatedBy } : {}),
    version: version ?? 0,
    inStock: stock > 0
  };

  return adminProductViewSchema.parse(projection);
}
