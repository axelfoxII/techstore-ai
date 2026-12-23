
import type {
  LlmCallOptions,
  LlmClient,
  LlmCompletion,
  LlmMessage,
  LlmToolCall,
  LlmToolDefinition
} from '../src/ai/deepseek.js';
import { demoProducts } from '../src/data/products.js';
import {
  buildSearchText,
  normalizeStorageKey,
  ProductAlreadyExistsError,
  ProductVersionConflictError,
  type ProductDeleteOptions,
  type ProductListFilters,
  type ProductMutationOptions,
  type ProductPage,
  type ProductPurgeClaimOptions,
  type ProductPurgeFailureOptions,
  type ProductReadOptions,
  type ProductRepository,
  type ProductUpdateValues,
  type UpdateImagesOptions
} from '../src/repositories/product.repository.js';
import {
  isProductDeleted,
  productSchema,
  specsSchemaForCategory,
  type Product,
  type ProductImage
} from '../src/schemas/product.js';

export class FakeRepository implements ProductRepository {
  private readonly products: Product[];

  /**
   * Réplica del `searchText` almacenado por el repositorio real. No se
   * recalcula desde los campos actuales: si una escritura no lo actualiza, la
   * búsqueda debe seguir devolviendo el índice antiguo (y la prueba fallar).
   */
  private readonly searchIndex = new Map<string, string>();

  constructor(products: Product[] = demoProducts) {
    // Copia profunda: las pruebas no deben mutar el catálogo global compartido.
    this.products = products.map((product) => structuredClone(product));

    for (const product of this.products) {
      this.searchIndex.set(product.id, buildSearchText(product));
    }
  }

  private visible(product: Product, options: ProductReadOptions = {}): boolean {
    if ((options.scope ?? 'commercial') === 'commercial') {
      return !isProductDeleted(product);
    }

    return options.includeDeleted !== false || !isProductDeleted(product);
  }

  async getById(
    id: string,
    options: ProductReadOptions = {}
  ): Promise<Product | null> {
    const product = this.products.find((candidate) => candidate.id === id);
    return product && this.visible(product, options) ? product : null;
  }

  async getByIds(
    ids: string[],
    options: ProductReadOptions = {}
  ): Promise<Product[]> {
    return ids
      .map((id) => this.products.find((product) => product.id === id))
      .filter(
        (product): product is Product =>
          product !== undefined && this.visible(product, options)
      );
  }

  async list(
    filters: ProductListFilters,
    options: ProductReadOptions = {}
  ): Promise<ProductPage> {
    const query = filters.q?.toLowerCase();
    const excludedIds = new Set(filters.excludedProductIds ?? []);
    const excludedBrands = new Set(
      (filters.excludedBrands ?? []).map((brand) => brand.toLowerCase())
    );

    const items = this.products
      .filter((product) => this.visible(product, options))
      .filter((product) => !excludedIds.has(product.id))
      .filter(
        (product) => !excludedBrands.has(product.brand.toLowerCase())
      )
      .filter(
        (product) =>
          !filters.category || product.category === filters.category
      )
      .filter((product) => {
        const specs = product.specs as Record<string, unknown>;

        if (
          filters.cpu !== undefined &&
          (typeof specs.cpu !== 'string' ||
            !specs.cpu.toLowerCase().includes(filters.cpu.toLowerCase()))
        ) {
          return false;
        }

        if (filters.ramGb !== undefined && specs.ramGb !== filters.ramGb) {
          return false;
        }

        if (
          filters.minRamGb !== undefined &&
          (typeof specs.ramGb !== 'number' || specs.ramGb < filters.minRamGb)
        ) {
          return false;
        }

        if (
          filters.maxRamGb !== undefined &&
          (typeof specs.ramGb !== 'number' || specs.ramGb > filters.maxRamGb)
        ) {
          return false;
        }

        if (
          filters.screenInches !== undefined &&
          specs.screenInches !== filters.screenInches
        ) {
          return false;
        }

        if (
          filters.curved !== undefined &&
          specs.curved !== filters.curved
        ) {
          return false;
        }

        if (filters.warranty === true && product.warranty === undefined) {
          return false;
        }

        if (filters.warranty === false && product.warranty !== undefined) {
          return false;
        }

        if (filters.warrantyMonths !== undefined) {
          const months =
            product.warranty === undefined
              ? undefined
              : product.warranty.unit === 'years'
                ? product.warranty.duration * 12
                : product.warranty.duration;

          if (months !== filters.warrantyMonths) {
            return false;
          }
        }

        return true;
      })
      .filter(
        (product) =>
          filters.minPrice === undefined || product.price >= filters.minPrice
      )
      .filter(
        (product) =>
          filters.maxPrice === undefined || product.price <= filters.maxPrice
      )
      .filter((product) => !filters.inStockOnly || product.stock > 0)
      .filter(
        (product) => !filters.outOfStockOnly || product.stock === 0
      )
      .filter((product) => {
        if (!query) {
          return true;
        }

        return (this.searchIndex.get(product.id) ?? '').includes(query);
      })
      .slice(0, filters.limit);

    return { items };
  }

  async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (
      !current ||
      current.purgeState !== undefined ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    const next: Product = {
      ...current,
      images,
      version: (current.version ?? 0) + 1,
      updatedAt: options.updatedAt,
      updatedBy: options.updatedBy
    };

    this.products[index] = next;
    return structuredClone(next);
  }

  async create(product: Product): Promise<Product> {
    if (this.products.some((candidate) => candidate.id === product.id)) {
      throw new ProductAlreadyExistsError(product.id);
    }

    const next = structuredClone(product);
    this.products.push(next);
    this.searchIndex.set(next.id, buildSearchText(next));
    return structuredClone(next);
  }

  
  async update(
    id: string,
    values: ProductUpdateValues,
    options: ProductMutationOptions
  ): Promise<Product> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (
      !current ||
      isProductDeleted(current) ||
      current.purgeState !== undefined ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    const updatedFields = {
      ...(values.name !== undefined ? { name: values.name } : {}),
      ...(values.brand !== undefined ? { brand: values.brand } : {}),
      ...(values.price !== undefined ? { price: values.price } : {}),
      ...(values.stock !== undefined ? { stock: values.stock } : {}),
      ...(values.description !== undefined
        ? { description: values.description }
        : {}),
      ...(values.keywords !== undefined ? { keywords: values.keywords } : {}),
      ...(values.warranty !== undefined && values.warranty !== null
        ? { warranty: values.warranty }
        : {})
    };

    // Las especificaciones se validan contra la categoría real del producto.
    // `specsSchemaForCategory` devuelve el esquema discriminado correcto, de
    // modo que unas specs incompatibles se rechazan en lugar de guardarse.
    const specs =
      values.specs === undefined
        ? current.specs
        : specsSchemaForCategory(current.category).parse(values.specs);

    const next: Product = productSchema.parse({
      ...current,
      ...updatedFields,
      specs,
      version: (current.version ?? 0) + 1,
      updatedAt: options.updatedAt,
      updatedBy: options.updatedBy
    });

    if (values.imageUrl === null) {
      delete next.imageUrl;
    } else if (values.imageUrl !== undefined) {
      next.imageUrl = values.imageUrl;
    }

    if (values.warranty === null) {
      delete next.warranty;
    } else if (values.warranty !== undefined) {
      next.warranty = values.warranty;
    }

    this.products[index] = next;

    // El índice solo cambia si la escritura lo trae calculado,
    // igual que el UpdateCommand real.
    if (values.searchText !== undefined) {
      this.searchIndex.set(id, values.searchText);
    }

    return structuredClone(next);
  }


  async softDelete(
    id: string,
    options: ProductDeleteOptions
  ): Promise<Product> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (
      !current ||
      isProductDeleted(current) ||
      current.purgeState !== undefined ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    const next: Product = {
      ...current,
      isDeleted: true,
      deletedAt: options.deletedAt,
      deletedBy: options.deletedBy,
      version: (current.version ?? 0) + 1,
      updatedAt: options.updatedAt,
      updatedBy: options.updatedBy
    };

    this.products[index] = next;
    return structuredClone(next);
  }

  async restore(
    id: string,
    options: ProductMutationOptions
  ): Promise<Product> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (
      !current ||
      !isProductDeleted(current) ||
      current.purgeState !== undefined ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    const { deletedAt: _deletedAt, deletedBy: _deletedBy, ...rest } = current;
    const next: Product = {
      ...rest,
      isDeleted: false,
      version: (current.version ?? 0) + 1,
      updatedAt: options.updatedAt,
      updatedBy: options.updatedBy
    };

    this.products[index] = next;
    return structuredClone(next);
  }

  async claimPurge(
    id: string,
    options: ProductPurgeClaimOptions
  ): Promise<Product> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;
    const requestedAt =
      current?.purgeRequestedAt !== undefined
        ? Date.parse(current.purgeRequestedAt)
        : Number.NaN;
    const leaseExpired =
      current?.purgeState === 'purging' &&
      Number.isFinite(requestedAt) &&
      requestedAt < Date.parse(options.leaseCutoff);

    if (
      !current ||
      !isProductDeleted(current) ||
      (current.purgeState !== undefined &&
        current.purgeState !== 'failed' &&
        !leaseExpired) ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    const next: Product = {
      ...current,
      purgeState: 'purging',
      purgeRequestedAt: options.updatedAt,
      purgeRequestedBy: options.updatedBy,
      version: (current.version ?? 0) + 1,
      updatedAt: options.updatedAt,
      updatedBy: options.updatedBy
    };

    delete next.purgeError;
    this.products[index] = next;
    return structuredClone(next);
  }

  async markPurgeFailed(
    id: string,
    options: ProductPurgeFailureOptions
  ): Promise<Product> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (
      !current ||
      !isProductDeleted(current) ||
      current.purgeState !== 'purging' ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    const next: Product = {
      ...current,
      purgeState: 'failed',
      purgeError: options.reason,
      version: (current.version ?? 0) + 1,
      updatedAt: options.updatedAt,
      updatedBy: options.updatedBy
    };

    this.products[index] = next;
    return structuredClone(next);
  }

  async hardDelete(
    id: string,
    options: ProductMutationOptions
  ): Promise<void> {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (
      !current ||
      !isProductDeleted(current) ||
      current.purgeState !== 'purging' ||
      (current.version ?? 0) !== options.expectedVersion
    ) {
      throw new ProductVersionConflictError();
    }

    this.products.splice(index, 1);
  }

  async findStorageKeyReferences(
    storageKeys: string[],
    excludeProductId: string
  ): Promise<Map<string, string[]>> {
    const wanted = new Set(storageKeys.map(normalizeStorageKey));
    const references = new Map<string, string[]>();

    if (wanted.size === 0) {
      return references;
    }

    for (const product of this.products) {
      if (product.id === excludeProductId) {
        continue;
      }

      for (const image of product.images ?? []) {
        if (image.storageKey === undefined) {
          continue;
        }

        const normalized = normalizeStorageKey(image.storageKey);

        if (!wanted.has(normalized)) {
          continue;
        }

        references.set(normalized, [
          ...(references.get(normalized) ?? []),
          product.id
        ]);
      }
    }

    return references;
  }

  /** Simula el soft delete para probar la ocultación comercial. */
  markDeleted(id: string, deletedAt: string, deletedBy: string): void {
    const index = this.products.findIndex((product) => product.id === id);
    const current = index >= 0 ? this.products[index] : undefined;

    if (!current) {
      return;
    }

    this.products[index] = {
      ...current,
      isDeleted: true,
      deletedAt,
      deletedBy,
      version: (current.version ?? 0) + 1
    };
  }
}

export class ScriptedLlm implements LlmClient {
  readonly calls: LlmMessage[][] = [];
  readonly toolSets: LlmToolDefinition[][] = [];
  readonly options: Array<LlmCallOptions | undefined> = [];

  constructor(private readonly script: LlmCompletion[]) {}

  async complete(
    messages: LlmMessage[],
    tools: LlmToolDefinition[],
    options?: LlmCallOptions
  ): Promise<LlmCompletion> {
    this.calls.push(structuredClone(messages));
    this.toolSets.push(structuredClone(tools));
    this.options.push(options ? structuredClone(options) : undefined);

    const next = this.script.shift();

    return next ?? { content: 'Sin respuesta programada.', toolCalls: [] };
  }
}

export function toolCall(
  name: string,
  args: Record<string, unknown>,
  id = 'call_1'
): LlmToolCall {
  return {
    id,
    type: 'function',
    function: { name, arguments: JSON.stringify(args) }
  };
}




