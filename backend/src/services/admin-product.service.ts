
import { randomUUID } from 'node:crypto';
import { AppError } from '../errors.js';
import {
  buildSearchText,
  InvalidCursorError,
  ProductAlreadyExistsError,
  ProductVersionConflictError,
  type ProductRepository,
  type ProductUpdateValues
} from '../repositories/product.repository.js';
import {
  isProductDeleted,
  productSchema,
  specsSchemaForCategory,
  toAdminProductView,
  type AdminProductFilters,
  type AdminProductView,
  type Category,
  type Product,
  type ProductCreateInput,
  type ProductUpdateInput
} from '../schemas/product.js';
import type { User } from '../schemas/user.js';

const PRODUCT_ID_PREFIX: Record<Category, string> = {
  laptop: 'lap',
  monitor: 'mon',
  peripheral: 'per',
  component: 'com'
};

function generateProductId(category: Category): string {
  return `${PRODUCT_ID_PREFIX[category]}-${randomUUID()}`;
}

export interface AdminProductListResult {
  items: AdminProductView[];
  count: number;
  nextCursor?: string;
}

/**
 * Gestión administrativa del catálogo.
 *
 * Invariantes:
 * - `id` y `category` se fijan en el alta. El identificador codifica la
 *   categoría (`lap|mon|per|com`), por lo que cambiarla rompería la coherencia
 *   del catálogo; la API lo rechaza con un error explícito.
 * - `specs` es editable y se valida contra la categoría real del producto.
 * - La baja es lógica: no se borra el registro ni sus imágenes.
 * - Toda escritura exige `expectedVersion`; los productos heredados sin
 *   `version` se tratan como versión 0 y la primera escritura la materializa.
 * - La proyección comercial y el chat nunca ven productos dados de baja.
 */
export class AdminProductService {
  constructor(
    private readonly repository: ProductRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  async list(filters: AdminProductFilters): Promise<AdminProductListResult> {
    try {
      const page = await this.repository.list(filters, {
        scope: 'admin',
        includeDeleted: filters.includeDeleted === true
      });
      const items = page.items.map(toAdminProductView);

      return {
        items,
        count: items.length,
        ...(page.nextCursor ? { nextCursor: page.nextCursor } : {})
      };
    } catch (error) {
      if (error instanceof InvalidCursorError) {
        throw new AppError(400, 'VALIDATION_ERROR', 'El cursor no es válido.');
      }

      throw error;
    }
  }

  async getById(id: string): Promise<AdminProductView> {
    const product = await this.repository.getById(id, {
      scope: 'admin',
      includeDeleted: true,
      consistentRead: true
    });

    if (!product) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un producto con ese identificador.'
      );
    }

    return toAdminProductView(product);
  }

  async create(
    input: ProductCreateInput,
    actor: User
  ): Promise<AdminProductView> {
    const timestamp = this.now().toISOString();
    const id = generateProductId(input.category);

    const product = productSchema.parse({
      ...input,
      id,
      currency: input.currency ?? 'USD',
      images: [],
      isDeleted: false,
      version: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
      createdBy: actor.userId,
      updatedBy: actor.userId
    });

    try {
      const created = await this.repository.create(product);
      return toAdminProductView(created);
    } catch (error) {
      if (error instanceof ProductAlreadyExistsError) {
        throw new AppError(
          409,
          'CONFLICT',
          'Ya existe un producto con ese identificador.'
        );
      }

      throw error;
    }
  }

  async update(
    id: string,
    input: ProductUpdateInput,
    actor: User
  ): Promise<AdminProductView> {
    const current = await this.getWritableProduct(id);
    this.assertExpectedVersion(current, input.expectedVersion);

    if (input.category !== undefined && input.category !== current.category) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'La categoría no se puede modificar: el identificador del producto la ' +
          'codifica. Crea un producto nuevo si necesitas otra categoría.'
      );
    }

    const specs =
      input.specs === undefined
        ? undefined
        : specsSchemaForCategory(current.category).parse(input.specs);

    const merged = {
      name: input.name ?? current.name,
      brand: input.brand ?? current.brand,
      category: current.category,
      keywords: input.keywords ?? current.keywords
    };
    const searchableChanged =
      input.name !== undefined ||
      input.brand !== undefined ||
      input.keywords !== undefined;

    const values: ProductUpdateValues = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.price !== undefined ? { price: input.price } : {}),
      ...(input.stock !== undefined ? { stock: input.stock } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.keywords !== undefined ? { keywords: input.keywords } : {}),
      ...(specs !== undefined ? { specs } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.warranty !== undefined ? { warranty: input.warranty } : {}),
      ...(searchableChanged
        ? { searchText: buildSearchText(merged) }
        : {})
    };

    try {
      const updated = await this.repository.update(id, values, {
        expectedVersion: input.expectedVersion,
        updatedAt: this.now().toISOString(),
        updatedBy: actor.userId
      });

      return toAdminProductView(updated);
    } catch (error) {
      if (error instanceof ProductVersionConflictError) {
        throw versionConflict(current.id);
      }

      throw error;
    }
  }

  async remove(
    id: string,
    expectedVersion: number,
    actor: User
  ): Promise<AdminProductView> {
    const current = await this.getWritableProduct(id);
    this.assertExpectedVersion(current, expectedVersion);
    const timestamp = this.now().toISOString();

    try {
      const deleted = await this.repository.softDelete(id, {
        expectedVersion,
        updatedAt: timestamp,
        updatedBy: actor.userId,
        deletedAt: timestamp,
        deletedBy: actor.userId
      });

      return toAdminProductView(deleted);
    } catch (error) {
      if (error instanceof ProductVersionConflictError) {
        throw versionConflict(id);
      }

      throw error;
    }
  }

  private assertExpectedVersion(product: Product, expectedVersion: number): void {
    if ((product.version ?? 0) !== expectedVersion) {
      throw versionConflict(product.id);
    }
  }

  private async getWritableProduct(id: string): Promise<Product> {
    const product = await this.repository.getById(id, {
      scope: 'admin',
      includeDeleted: true,
      consistentRead: true
    });

    if (!product) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un producto con ese identificador.'
      );
    }

    if (product.purgeState !== undefined) {
      throw new AppError(
        409,
        'CONFLICT',
        'El producto tiene una eliminación definitiva en curso o fallida y no ' +
          'admite cambios.',
        { productId: id, reason: 'PURGE_IN_PROGRESS' }
      );
    }

    if (isProductDeleted(product)) {
      throw new AppError(
        409,
        'CONFLICT',
        'El producto está eliminado lógicamente y no admite cambios.'
      );
    }

    return product;
  }
}

function versionConflict(id: string): AppError {
  return new AppError(
    409,
    'CONFLICT',
    'El producto fue modificado por otra operación. Recargue los datos e ' +
      'inténtelo de nuevo.',
    { productId: id, reason: 'VERSION_CONFLICT' }
  );
}
