import { z } from 'zod';
import type { LlmToolDefinition } from './deepseek.js';
import type { ProductRepository } from '../repositories/product.repository.js';
import {
  toProductView,
  type Product,
  type ProductView
} from '../schemas/product.js';
import {
  checkProductStockArgsSchema,
  compareProductsArgsSchema,
  getProductDetailsArgsSchema,
  searchProductsArgsSchema,
  type SearchProductsArgs
} from '../schemas/tools.js';
import {
  constraintsFromSearchArgs,
  enforceSearchArgs,
  type CustomerConstraints
} from '../services/commercial-constraints.js';

export const toolDefinitions: LlmToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'search_products',
      description:
        'Busca coincidencias reales en el catálogo por categoría, texto, CPU, RAM, pulgadas y rango de precio. Incluye productos activos agotados: revisa inStock en cada resultado. Usa minRamGb/maxRamGb para mínimos/máximos; ramGb solo para igualdad exacta. No relajes las restricciones del cliente.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          category: {
            type: 'string',
            enum: ['laptop', 'monitor', 'peripheral', 'component']
          },
          query: { type: 'string', minLength: 1, maxLength: 80 },
          cpu: { type: 'string', minLength: 2, maxLength: 40 },
          ramGb: {
            type: 'number',
            minimum: 4,
            maximum: 128,
            description: 'Igualdad exacta de RAM en GB.'
          },
          minRamGb: {
            type: 'number',
            minimum: 4,
            maximum: 128,
            description: 'RAM mínima inclusiva en GB.'
          },
          maxRamGb: {
            type: 'number',
            minimum: 4,
            maximum: 128,
            description: 'RAM máxima inclusiva en GB.'
          },
          screenInches: { type: 'number', minimum: 8, maximum: 60 },
          curved: {
            type: 'boolean',
            description: 'Filtra monitores curvos (true) o planos (false).'
          },
          warranty: {
            type: 'string',
            enum: ['any', 'none'],
            description:
              'Filtra productos con cualquier garantía (any) o sin garantía (none).'
          },
          warrantyMonths: {
            type: 'number',
            minimum: 1,
            description:
              'Duración exacta de garantía normalizada a meses; 1 año equivale a 12 meses.'
          },
          minPrice: { type: 'number', minimum: 0, maximum: 100000 },
          maxPrice: { type: 'number', minimum: 0, maximum: 100000 },
          inStockOnly: {
            type: 'boolean',
            default: true,
            description:
              'Compatibilidad. El backend incluye productos activos agotados; consulta inStock en cada resultado.'
          },
          outOfStockOnly: {
            type: 'boolean',
            description: 'Solo productos agotados (stock = 0).'
          },
          limit: { type: 'number', minimum: 1, maximum: 10, default: 5 }

        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_product_details',
      description:
        'Obtiene la ficha completa de un producto real por su identificador.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['id'],
        properties: {
          id: { type: 'string', pattern: '^(lap|mon|per|com)-\\d{3}$' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'check_product_stock',
      description:
        'Consulta la disponibilidad real de un producto por su identificador.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['id'],
        properties: {
          id: { type: 'string', pattern: '^(lap|mon|per|com)-\\d{3}$' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'compare_products',
      description:
        'Compara entre 2 y 4 productos reales del catálogo por sus identificadores.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['ids'],
        properties: {
          ids: {
            type: 'array',
            minItems: 2,
            maxItems: 4,
            uniqueItems: true,
            items: { type: 'string', pattern: '^(lap|mon|per|com)-\\d{3}$' }
          }
        }
      }
    }
  }
];

export type ToolResultKind =
  | 'search'
  | 'detail'
  | 'stock'
  | 'comparison'
  | 'error';

export interface ToolExecution {
  result: unknown;
  products: Product[];
  kind: ToolResultKind;
}

function validationError(error: z.ZodError): ToolExecution {
  return {
    result: {
      ok: false,
      error: {
        code: 'INVALID_ARGUMENTS',
        message: 'Los argumentos de la herramienta no son válidos.',
        issues: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message
        }))
      }
    },
    products: [],
    kind: 'error'
  };
}

function parseArguments(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/**
 * Interpreta los argumentos de una búsqueda sin ejecutarla. ChatService lo usa
 * para fijar las restricciones del turno antes de la primera consulta.
 */
export function parseSearchProductsArguments(
  rawArguments: string
): SearchProductsArgs | undefined {
  const args = parseArguments(rawArguments);

  if (args === undefined) {
    return undefined;
  }

  const parsed = searchProductsArgsSchema.safeParse(args);

  return parsed.success ? parsed.data : undefined;
}

export class ToolExecutor {
  constructor(private readonly repository: ProductRepository) { }

  async execute(
    name: string,
    rawArguments: string,
    options: { constraints?: CustomerConstraints } = {}
  ): Promise<ToolExecution> {
    const args = parseArguments(rawArguments);

    if (args === undefined) {
      return {
        result: {
          ok: false,
          error: {
            code: 'INVALID_ARGUMENTS',
            message: 'Los argumentos no son JSON válido.'
          }
        },
        products: [],
        kind: 'error'
      };
    }

    switch (name) {
      case 'search_products':
        return this.search(args, options.constraints);
      case 'get_product_details':
        return this.getDetails(args);
      case 'check_product_stock':
        return this.checkStock(args);
      case 'compare_products':
        return this.compare(args);
      default:
        return {
          result: {
            ok: false,
            error: {
              code: 'TOOL_NOT_ALLOWED',
              message: `Herramienta no autorizada: ${name}`
            }
          },
          products: [],
          kind: 'error'
        };
    }
  }

  private async search(
    args: unknown,
    constraints?: CustomerConstraints
  ): Promise<ToolExecution> {
    const parsed = searchProductsArgsSchema.safeParse(args);

    if (!parsed.success) {
      return validationError(parsed.error);
    }

    // El backend es la autoridad: reescribe la búsqueda para que no pueda
    // relajar las restricciones del cliente. Las llamadas directas sin
    // restricciones resueltas usan los argumentos como condiciones.
    const effective = enforceSearchArgs(
      parsed.data,
      constraints ?? constraintsFromSearchArgs(parsed.data)
    );
    const {
      query,
      limit,
      warranty,
      warrantyMonths,
      ...rest
    } = effective;

    const excludedIds = new Set(constraints?.excludedProductIds ?? []);
    const excludedBrands = new Set(
      (constraints?.excludedBrands ?? []).map((brand) => brand.toLowerCase())
    );

    // El repositorio compensa la paginación para que las exclusiones no
    // reduzcan el número de resultados solicitado. El filtro posterior se
    // conserva como defensa adicional.
    const page = await this.repository.list({
      ...rest,
      ...(query ? { q: query } : {}),
      ...(warranty !== undefined ? { warranty: warranty === 'any' } : {}),
      ...(warrantyMonths !== undefined ? { warrantyMonths } : {}),
      excludedProductIds: [...excludedIds],
      excludedBrands: [...excludedBrands],
      limit
    });

    const items = page.items.filter(
      (product) =>
        !excludedIds.has(product.id) &&
        !excludedBrands.has(product.brand.toLowerCase())
    );

    const views: ProductView[] = items.map(toProductView);
    const adjusted =
      parsed.data.category !== effective.category ||
      parsed.data.cpu !== effective.cpu ||
      parsed.data.minPrice !== effective.minPrice ||
      parsed.data.maxPrice !== effective.maxPrice ||
      parsed.data.ramGb !== effective.ramGb ||
      parsed.data.minRamGb !== effective.minRamGb ||
      parsed.data.maxRamGb !== effective.maxRamGb ||
      parsed.data.screenInches !== effective.screenInches ||
      parsed.data.curved !== effective.curved ||
      parsed.data.warranty !== effective.warranty ||
      parsed.data.warrantyMonths !== effective.warrantyMonths ||
      parsed.data.inStockOnly !== effective.inStockOnly ||
      parsed.data.outOfStockOnly !== effective.outOfStockOnly ||
      excludedIds.size > 0 ||
      excludedBrands.size > 0;

    return {
      result: {
        ok: true,
        data: {
          items: views,
          count: views.length,
          excluded: page.items.length - items.length,
          appliedFilters: effective,
          adjusted
        }
      },
      products: items,
      kind: 'search'
    };
  }

  private async getDetails(args: unknown): Promise<ToolExecution> {
    const parsed = getProductDetailsArgsSchema.safeParse(args);

    if (!parsed.success) {
      return validationError(parsed.error);
    }

    const product = await this.repository.getById(parsed.data.id);

    if (!product) {
      return {
        result: {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'No existe un producto con ese identificador.'
          }
        },
        products: [],
        kind: 'error'
      };
    }

    return {
      result: { ok: true, data: toProductView(product) },
      products: [product],
      kind: 'detail'
    };
  }

  private async checkStock(args: unknown): Promise<ToolExecution> {
    const parsed = checkProductStockArgsSchema.safeParse(args);

    if (!parsed.success) {
      return validationError(parsed.error);
    }

    const product = await this.repository.getById(parsed.data.id);

    if (!product) {
      return {
        result: {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'No existe un producto con ese identificador.'
          }
        },
        products: [],
        kind: 'error'
      };
    }

    return {
      result: {
        ok: true,
        data: {
          id: product.id,
          name: product.name,
          stock: product.stock,
          inStock: product.stock > 0
        }
      },
      products: [product],
      kind: 'stock'
    };
  }

  private async compare(args: unknown): Promise<ToolExecution> {
    const parsed = compareProductsArgsSchema.safeParse(args);

    if (!parsed.success) {
      return validationError(parsed.error);
    }

    const products = await this.repository.getByIds(parsed.data.ids);
    const foundIds = new Set(products.map((product) => product.id));
    const missing = parsed.data.ids.filter((id) => !foundIds.has(id));

    return {
      result: {
        ok: true,
        data: {
          items: products.map(toProductView),
          missing
        }
      },
      products,
      kind: 'comparison'
    };
  }
}
