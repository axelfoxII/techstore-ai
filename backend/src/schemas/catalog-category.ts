import { z } from 'zod';
import { productIdSchema, categorySchema } from './product.js';

/**
 * Categoría comercial reservada. Es un registro real en
 * `CATALOG_CATEGORIES_TABLE`; no vive en `PRODUCTS_TABLE`.
 */
export const UNCATEGORIZED_CATEGORY_ID = 'uncategorized';
export const UNCATEGORIZED_CATEGORY_NAME = 'Sin categoría';

/** Identificador opaco de una categoría comercial. */
export const CATEGORY_ID_PATTERN =
  /^cat-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const catalogCategoryIdSchema = z
  .string()
  .regex(CATEGORY_ID_PATTERN, 'ID de categoría inválido');

export const categorySelectionIdSchema = z.union([
  catalogCategoryIdSchema,
  z.literal(UNCATEGORIZED_CATEGORY_ID)
]);

/** Recorta y colapsa espacios sin alterar mayúsculas ni acentos. */
export function sanitizeCategoryName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Normaliza para comparar nombres sin distinguir mayúsculas ni acentos. */
export function normalizeCategoryName(value: string): string {
  return sanitizeCategoryName(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const catalogCategoryNameSchema = z
  .string()
  .transform(sanitizeCategoryName)
  .pipe(
    z
      .string()
      .min(2, 'El nombre debe tener al menos 2 caracteres.')
      .max(60, 'El nombre no puede superar 60 caracteres.')
  );

export const catalogCategoryCreateSchema = z
  .object({ name: catalogCategoryNameSchema })
  .strict();

export type CatalogCategoryCreateInput = z.input<
  typeof catalogCategoryCreateSchema
>;

export const catalogCategoryUpdateSchema = z
  .object({
    name: catalogCategoryNameSchema.optional(),
    isActive: z.boolean().optional(),
    expectedVersion: z.number().int().nonnegative()
  })
  .strict()
  .refine((value) => value.name !== undefined || value.isActive !== undefined, {
    message: 'Indica un nombre o un estado para actualizar.'
  });

export type CatalogCategoryUpdateInput = z.infer<
  typeof catalogCategoryUpdateSchema
>;

export const catalogCategoryDeleteSchema = z
  .object({ expectedVersion: z.number().int().nonnegative() })
  .strict();

export const catalogCategoryListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: z.string().max(1000).optional()
  })
  .strict();

export type CatalogCategoryListQuery = z.infer<
  typeof catalogCategoryListQuerySchema
>;

export type CatalogCategoryProductsQuery = CatalogCategoryListQuery;

export const catalogCategoryProductsQuerySchema =
  catalogCategoryListQuerySchema;

export const catalogAssignmentsQuerySchema = z
  .object({
    productIds: z
      .string()
      .min(1, 'Indica al menos un producto.')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
      )
      .pipe(z.array(productIdSchema).min(1).max(100))
  })
  .strict();

export type CatalogAssignmentsQuery = z.infer<
  typeof catalogAssignmentsQuerySchema
>;

/** Registro persistido de una categoría comercial. */
export interface CatalogCategoryRecord {
  id: string;
  name: string;
  normalizedName: string;
  isActive: boolean;
  isReserved: boolean;
  productCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** Registro de pertenencia producto -> categoría, persistido aparte. */
export interface CatalogCategoryAssociation {
  categoryId: string;
  productId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogCategoryView {
  id: string;
  name: string;
  isActive: boolean;
  isReserved: boolean;
  productCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogCategoryPage {
  items: CatalogCategoryView[];
  nextCursor?: string;
}

export interface CatalogCategoryAssociationPage {
  items: CatalogCategoryAssociation[];
  nextCursor?: string;
}

export interface CatalogProductAssignmentView {
  productId: string;
  categoryId: string;
  categoryName: string;
  isActive: boolean;
}

export function toCatalogCategoryView(
  record: CatalogCategoryRecord
): CatalogCategoryView {
  return {
    id: record.id,
    name: record.name,
    isActive: record.isActive,
    isReserved: record.isReserved,
    productCount: record.productCount,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

/** Categorías comerciales iniciales, asociadas al tipo técnico del producto. */
export const TECHNICAL_CATEGORY_SEED: ReadonlyArray<{
  technical: z.infer<typeof categorySchema>;
  name: string;
}> = [
  { technical: 'laptop', name: 'Laptops' },
  { technical: 'monitor', name: 'Monitores' },
  { technical: 'peripheral', name: 'Periféricos' },
  { technical: 'component', name: 'Componentes' }
];
