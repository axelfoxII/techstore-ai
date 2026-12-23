import { z } from 'zod';
import {
  categorySchema,
  cpuFilterSchema,
  priceFilterSchema,
  productIdSchema,
  queryTextSchema,
  ramGbFilterSchema,
  screenInchesFilterSchema
} from './product.js';

const priceRangeShape = {
  minPrice: priceFilterSchema.optional(),
  maxPrice: priceFilterSchema.optional()
};

export const searchProductsArgsSchema = z
  .object({
    category: categorySchema.optional(),
    query: queryTextSchema.optional(),
    cpu: cpuFilterSchema.optional(),
    // Igualdad exacta (compatibilidad).
    ramGb: ramGbFilterSchema.optional(),
    // Mínimo y máximo inclusivos.
    minRamGb: ramGbFilterSchema.optional(),
    maxRamGb: ramGbFilterSchema.optional(),
    screenInches: screenInchesFilterSchema.optional(),
    curved: z.boolean().optional(),
    /** Filtro de garantía: cualquier garantía o ausencia de ella. */
    warranty: z.enum(['any', 'none']).optional(),
    /** Duración exacta de garantía normalizada a meses. */
    warrantyMonths: z.number().int().positive().optional(),
    ...priceRangeShape,
    // Se conserva por compatibilidad. Las búsquedas genéricas incluyen
    // productos activos agotados; el estado se muestra en `inStock`.
    inStockOnly: z.boolean().default(true),
    /** Filtro interno para "solo agotados". */
    outOfStockOnly: z.boolean().optional(),
    limit: z.number().int().min(1).max(10).default(5)
  })
  .strict()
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
  )
  .refine(
    (value) =>
      value.warranty !== 'none' || value.warrantyMonths === undefined,
    {
      message: 'warrantyMonths no puede combinarse con warranty=none',
      path: ['warrantyMonths']
    }
  );

export type SearchProductsArgs = z.infer<typeof searchProductsArgsSchema>;

export const getProductDetailsArgsSchema = z
  .object({ id: productIdSchema })
  .strict();

export const checkProductStockArgsSchema = z
  .object({ id: productIdSchema })
  .strict();

export const compareProductsArgsSchema = z
  .object({
    ids: z
      .array(productIdSchema)
      .min(2)
      .max(4)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'Los IDs deben ser únicos'
      })
  })
  .strict();

export type CompareProductsArgs = z.infer<typeof compareProductsArgsSchema>;
