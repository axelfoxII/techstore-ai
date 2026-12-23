import { AppError } from '../errors.js';
import type { ProductRepository } from '../repositories/product.repository.js';
import { InvalidCursorError } from '../repositories/product.repository.js';
import {
  toProductView,
  type ProductFilters,
  type ProductView
} from '../schemas/product.js';

export interface ProductListResult {
  items: ProductView[];
  count: number;
  nextCursor?: string;
}

export class ProductService {
  constructor(private readonly repository: ProductRepository) {}

  async list(filters: ProductFilters): Promise<ProductListResult> {
    try {
      const page = await this.repository.list(filters);
      const items = page.items.map(toProductView);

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

  async getById(id: string): Promise<ProductView> {
    const product = await this.repository.getById(id);

    if (!product) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No existe un producto con ese identificador.'
      );
    }

    return toProductView(product);
  }
}
