import {
  BatchGetCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
  type QueryCommandInput,
  type ScanCommandInput
} from '@aws-sdk/lib-dynamodb';
import {
  ConditionalCheckFailedException,
  type DynamoDBClient
} from '@aws-sdk/client-dynamodb';
import { env } from '../config/env.js';
import {
  isProductDeleted,
  productSchema,
  warrantyDurationMonths,
  type Product,
  type ProductFilters,
  type ProductImage
} from '../schemas/product.js';

export interface ProductPage {
  items: Product[];
  nextCursor?: string;
}

/**
 * Filtros internos del listado. `excludedProductIds` no forma parte del
 * contrato HTTP: lo usan las búsquedas comerciales para que la paginación
 * compense los productos excluidos antes de completar el límite solicitado.
 */
export type ProductListFilters = ProductFilters & {
  excludedProductIds?: string[];
  excludedBrands?: string[];
  warranty?: boolean;
  warrantyMonths?: number;
};

export type ProductScope = 'commercial' | 'admin';

export interface ProductReadOptions {
  /**
   * `commercial` (por defecto) oculta los productos con soft delete.
   * `admin` permite leerlos para las rutas administrativas.
   */
  scope?: ProductScope;
  /**
   * Solo aplica al scope `admin`. Por defecto el listado administrativo oculta
   * los productos dados de baja; `true` los incluye para su consulta.
   */
  includeDeleted?: boolean;
  /** Lectura fuerte para las rutas que lo requieran. */
  consistentRead?: boolean;
}

export interface UpdateImagesOptions {
  /** Versión leída por el servicio; habilita concurrencia optimista. */
  expectedVersion: number;
  updatedAt: string;
  updatedBy: string;
}

/** Campos comerciales mutables por un ADMIN; el resto es inmutable. */
export interface ProductUpdateValues {
  name?: string;
  brand?: string;
  price?: number;
  stock?: number;
  description?: string;
  keywords?: string[];
  /** Especificaciones ya validadas por la categoría del producto. */
  specs?: Product['specs'];
  /** `null` elimina la imagen heredada; `undefined` la conserva. */
  imageUrl?: string | null;
  /** `null` elimina la garantía; ausente la conserva. */
  warranty?: Product['warranty'] | null;
  /**
   * Índice de búsqueda derivado de nombre, marca, categoría y palabras clave.
   * Lo calcula el servicio con los valores ya fusionados para que la escritura
   * siga siendo una única operación atómica.
   */
  searchText?: string;
}

export interface ProductMutationOptions {
  /** Versión leída por el servicio; habilita concurrencia optimista. */
  expectedVersion: number;
  updatedAt: string;
  updatedBy: string;
}

export interface ProductDeleteOptions extends ProductMutationOptions {
  deletedAt: string;
  deletedBy: string;
}

export interface ProductPurgeClaimOptions extends ProductMutationOptions {
  /**
   * Instante límite del *lease*. Una purga marcada `purging` anterior a este
   * instante se considera abandonada y puede reclamarse de nuevo.
   */
  leaseCutoff: string;
}

export interface ProductPurgeFailureOptions extends ProductMutationOptions {
  reason: string;
}

export interface ProductRepository {
  getById(id: string, options?: ProductReadOptions): Promise<Product | null>;
  getByIds(ids: string[], options?: ProductReadOptions): Promise<Product[]>;
  list(filters: ProductListFilters, options?: ProductReadOptions): Promise<ProductPage>;
  /**
   * Reemplaza exclusivamente la galería de imágenes y los metadatos de
   * auditoría. No modifica campos comerciales del producto.
   *
   * @throws ProductVersionConflictError si la versión cambió o el producto
   *   dejó de existir.
   * @throws ProductImagesCommittedError cuando DynamoDB aceptó la escritura
   *   pero la respuesta no pudo interpretarse. El llamador debe tratarla como
   *   un commit confirmado y no debe reintentar la escritura.
   */
  updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product>;

  /**
   * Crea un producto nuevo. La condición `attribute_not_exists(id)` garantiza
   * la unicidad incluso con altas concurrentes.
   *
   * @throws ProductAlreadyExistsError si el identificador ya está ocupado.
   */
  create(product: Product): Promise<Product>;

  /**
   * Actualiza exclusivamente campos comerciales mutables, `specs` y los
   * metadatos de auditoría. No permite cambiar `id` ni `category`, y nunca
   * reescribe la galería: los `images` existentes se conservan.
   *
   * @throws ProductVersionConflictError si la versión cambió o el producto
   *   dejó de existir.
   */
  update(
    id: string,
    values: ProductUpdateValues,
    options: ProductMutationOptions
  ): Promise<Product>;

  /**
   * Baja lógica: marca `isDeleted` y conserva el registro y sus imágenes.
   *
   * @throws ProductVersionConflictError si la versión cambió, el producto dejó
   *   de existir o ya estaba dado de baja.
   */
  softDelete(id: string, options: ProductDeleteOptions): Promise<Product>;

  /**
   * Reactiva un producto inactivo conservando id, datos, stock e imágenes.
   *
   * @throws ProductVersionConflictError si la versión cambió, el producto no
   *   existe, ya está activo o tiene una purga en curso/fallida.
   */
  restore(id: string, options: ProductMutationOptions): Promise<Product>;

  /**
   * Reclama la purga definitiva de un producto inactivo. Solo una operación
   * puede mantener el *lease*; una purga abandonada puede reclamarse de nuevo.
   */
  claimPurge(id: string, options: ProductPurgeClaimOptions): Promise<Product>;

  /** Marca un fallo parcial para permitir un reintento idempotente. */
  markPurgeFailed(
    id: string,
    options: ProductPurgeFailureOptions
  ): Promise<Product>;

  /**
   * Borra definitivamente la fila, únicamente si sigue en `purging` y la
   * versión reclamada no cambió.
   */
  hardDelete(id: string, options: ProductMutationOptions): Promise<void>;

  /**
   * Devuelve las referencias a las claves de almacenamiento indicadas en otros
   * productos, incluyendo los inactivos. La clave del mapa está normalizada.
   */
  findStorageKeyReferences(
    storageKeys: string[],
    excludeProductId: string
  ): Promise<Map<string, string[]>>;
}

type StoredProduct = Product & { searchText: string };

const TABLE = env.PRODUCTS_TABLE;
const CATEGORY_INDEX = 'category-price-index';

// Política autorizada H-02: 1 llamada inicial + 5 reintentos adicionales.
const MAX_BATCH_GET_ATTEMPTS = 6;

export class InvalidCursorError extends Error {
  constructor() {
    super('Cursor inválido');
    this.name = 'InvalidCursorError';
  }
}

/**
 * DynamoDB no admite lecturas fuertemente consistentes sobre índices
 * secundarios globales. Cuando se solicita `consistentRead` en una consulta
 * por categoría (Query sobre `category-price-index`) se rechaza la operación
 * en lugar de ignorar la opción silenciosamente.
 */
export class StrongConsistencyUnsupportedError extends Error {
  constructor() {
    super(
      'La lectura fuertemente consistente no está soportada sobre el índice ' +
        'category-price-index. Use una consulta sin categoría (Scan) o ' +
        'elimine la opción consistentRead.'
    );
    this.name = 'StrongConsistencyUnsupportedError';
  }
}

export interface ProductVersionConflictOptions {
  /**
   * `true` solo si la única tentativa fue rechazada por condición.
   * Nunca se deduce de un error de red o de un conflicto sin metadatos.
   */
  definitelyNotCommitted?: boolean;
}

/**
 * La versión del producto cambió entre la lectura y la escritura de la
 * galería, o el producto dejó de existir.
 */
export class ProductVersionConflictError extends Error {
  readonly definitelyNotCommitted: boolean;

  constructor(options: ProductVersionConflictOptions = {}) {
    super('La galería del producto fue modificada por otra operación.');
    this.name = 'ProductVersionConflictError';
    this.definitelyNotCommitted = options.definitelyNotCommitted === true;
  }
}

/**
 * La escritura fue aceptada por DynamoDB, pero la respuesta no pudo
 * interpretarse. No es un error ambiguo: el commit ya ocurrió.
 */
export class ProductImagesCommittedError extends Error {
  constructor(
    readonly productId: string,
    readonly images: ProductImage[],
    cause?: unknown
  ) {
    super(
      'La actualización de imágenes fue confirmada, pero no se pudo leer su resultado.',
      cause === undefined ? undefined : { cause }
    );
    this.name = 'ProductImagesCommittedError';
  }
}

/** Ya existe un producto con ese identificador. */
export class ProductAlreadyExistsError extends Error {
  constructor(readonly productId: string) {
    super('Ya existe un producto con ese identificador.');
    this.name = 'ProductAlreadyExistsError';
  }
}

function isConditionalCheckFailed(error: unknown): boolean {
  return (
    error instanceof ConditionalCheckFailedException ||
    (error instanceof Error &&
      error.name === 'ConditionalCheckFailedException')
  );
}

/**
 * Lee el número de tentativas que Smithy adjunta a los errores modelados.
 * Solo `attempts === 1` permite afirmar que la condición fue rechazada sin
 * reintentos. Cualquier otro valor es desconocido.
 */
export function getAttempts(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  const metadata = (error as { $metadata?: { attempts?: unknown } }).$metadata;

  return typeof metadata?.attempts === 'number'
    ? metadata.attempts
    : undefined;
}

/**
 * Interpreta el resultado de `UpdateCommand` después de que DynamoDB confirmó
 * la escritura. Un fallo de parseo se convierte en commit confirmado.
 */
export function interpretUpdateResult(
  productId: string,
  images: ProductImage[],
  result: { Attributes?: Record<string, unknown> | undefined }
): Product {
  if (!result.Attributes) {
    throw new ProductImagesCommittedError(productId, images);
  }

  try {
    return fromStoredItem(result.Attributes);
  } catch (error) {
    throw new ProductImagesCommittedError(productId, images, error);
  }
}

/**
 * Interpreta el resultado de una escritura administrativa ya confirmada. Si
 * DynamoDB no devolvió el elemento, la operación igualmente se completó.
 */
function interpretMutationResult(
  productId: string,
  operation: string,
  result: { Attributes?: Record<string, unknown> | undefined }
): Product {
  if (!result.Attributes) {
    throw new Error(
      `La ${operation} del producto ${productId} fue confirmada, pero no se ` +
        'pudo leer su resultado.'
    );
  }

  return fromStoredItem(result.Attributes);
}

/**
 * Índice de búsqueda almacenado en DynamoDB. Debe recalcularse en la misma
 * escritura que modifica cualquiera de sus componentes (nombre, marca o
 * palabras clave); la categoría es inmutable.
 */
export function buildSearchText(fields: {
  name: string;
  brand: string;
  category: string;
  keywords: string[];
}): string {
  return [fields.name, fields.brand, fields.category, ...fields.keywords]
    .join(' ')
    .toLowerCase();
}

/**
 * Normaliza una clave de almacenamiento para comparar referencias entre
 * productos. Se aplica la misma defensa conservadora que en galería: ante
 * mayúsculas o separadores distintos, se preserva el archivo antes que
 * borrarlo por error.
 */
export function normalizeStorageKey(value: string): string {
  return value.replace(/\\/g, '/').toLowerCase();
}

/**
 * Acepta exclusivamente la versión observada. Un producto heredado sin
 * atributo `version` solo puede escribirse con `expectedVersion = 0`.
 */
function versionCondition(): string {
  return (
    '(#version = :expectedVersion OR ' +
    '(attribute_not_exists(#version) AND :expectedVersion = :zero))'
  );
}

function toStoredProduct(product: Product): StoredProduct {
  const searchText = buildSearchText(product);

  return {
    ...product,
    // Defaults compatibles con los 24 productos existentes. Los registros
    // antiguos que no tienen estos atributos siguen siendo válidos.
    isDeleted: product.isDeleted ?? false,
    images: product.images ?? [],
    version: product.version ?? 0,
    searchText
  };
}

function fromStoredItem(item: Record<string, unknown>): Product {
  const { searchText: _searchText, ...rest } = item;
  return productSchema.parse(rest);
}

function encodeCursor(key: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(key), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): Record<string, unknown> {
  let parsed: unknown;

  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw new InvalidCursorError();
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new InvalidCursorError();
  }

  return parsed as Record<string, unknown>;
}

/**
 * Filtros que dependen de `specs` (atributos anidados) y que DynamoDB no puede
 * comparar de forma insensible a mayúsculas. Se aplican en memoria sobre filas
 * YA leídas de DynamoDB; nunca generan datos nuevos.
 */
function matchesSpecFilters(
  product: Product,
  filters: ProductListFilters
): boolean {
  const specs = product.specs as Record<string, unknown>;

  if (filters.warranty === true && product.warranty === undefined) {
    return false;
  }

  if (filters.warranty === false && product.warranty !== undefined) {
    return false;
  }

  if (filters.warrantyMonths !== undefined) {
    const months = warrantyDurationMonths(product.warranty);

    if (months !== filters.warrantyMonths) {
      return false;
    }
  }

  if (filters.cpu !== undefined) {
    const cpu = specs.cpu;

    if (
      typeof cpu !== 'string' ||
      !cpu.toLowerCase().includes(filters.cpu.toLowerCase())
    ) {
      return false;
    }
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

  return true;
}

function buildFilter(
  filters: ProductFilters,
  options: { includePrice: boolean; scope: ProductScope; includeDeleted: boolean }
): {
  expression?: string;
  names: Record<string, string>;
  values: Record<string, unknown>;
} {
  const parts: string[] = [];
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};

  // El catálogo comercial nunca debe ver productos con soft delete. El scope
  // administrativo los incluye por compatibilidad con la gestión de imágenes y
  // el listado administrativo los excluye explícitamente cuando corresponde.
  if (options.scope === 'commercial' || options.includeDeleted === false) {
    parts.push('(attribute_not_exists(#isDeleted) OR #isDeleted = :false)');
    names['#isDeleted'] = 'isDeleted';
    values[':false'] = false;
  }

  if (filters.minPrice !== undefined && options.includePrice) {
    parts.push('#price >= :minPrice');
    names['#price'] = 'price';
    values[':minPrice'] = filters.minPrice;
  }

  if (filters.maxPrice !== undefined && options.includePrice) {
    parts.push('#price <= :maxPrice');
    names['#price'] = 'price';
    values[':maxPrice'] = filters.maxPrice;
  }

  if (filters.inStockOnly) {
    parts.push('#stock > :zero');
    names['#stock'] = 'stock';
    values[':zero'] = 0;
  }

  if (filters.outOfStockOnly) {
    parts.push('#stock = :zero');
    names['#stock'] = 'stock';
    values[':zero'] = 0;
  }

  if (filters.q) {
    parts.push('contains(#searchText, :query)');
    names['#searchText'] = 'searchText';
    values[':query'] = filters.q.toLowerCase();
  }

  return {
    ...(parts.length > 0 ? { expression: parts.join(' AND ') } : {}),
    names,
    values
  };
}

export class DynamoProductRepository implements ProductRepository {
  private readonly doc: DynamoDBDocumentClient;
  private readonly table: string;

  constructor(client: DynamoDBClient, table: string = TABLE) {
    this.doc = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true }
    });
    this.table = table;
  }

  async getById(
    id: string,
    options: ProductReadOptions = {}
  ): Promise<Product | null> {
    const result = await this.doc.send(
      new GetCommand({
        TableName: this.table,
        Key: { id },
        ConsistentRead: options.consistentRead ?? false
      })
    );

    if (!result.Item) {
      return null;
    }

    const product = fromStoredItem(result.Item);

    if ((options.scope ?? 'commercial') === 'commercial' && isProductDeleted(product)) {
      return null;
    }

    return product;
  }

  async getByIds(
    ids: string[],
    options: ProductReadOptions = {}
  ): Promise<Product[]> {
    if (ids.length === 0) {
      return [];
    }

    const uniqueIds = [...new Set(ids)];
    const found = new Map<string, Product>();
    const scope = options.scope ?? 'commercial';

    for (let index = 0; index < uniqueIds.length; index += 100) {
      const chunk = uniqueIds.slice(index, index + 100);
      let pendingKeys = chunk.map((id) => ({ id }));
      let attempts = 0;

      while (pendingKeys.length > 0) {
        if (attempts >= MAX_BATCH_GET_ATTEMPTS) {
          throw new Error(
            `BatchGetItem devolvió UnprocessedKeys tras ${MAX_BATCH_GET_ATTEMPTS} ` +
              'intentos (1 inicial + 5 reintentos).'
          );
        }

        attempts += 1;

        const result = await this.doc.send(
          new BatchGetCommand({
            RequestItems: {
              [this.table]: {
                Keys: pendingKeys,
                ConsistentRead: options.consistentRead ?? false
              }
            }
          })
        );

        for (const item of result.Responses?.[this.table] ?? []) {
          const product = fromStoredItem(item);

          if (scope === 'commercial' && isProductDeleted(product)) {
            continue;
          }

          found.set(product.id, product);
        }

        pendingKeys =
          result.UnprocessedKeys?.[this.table]?.Keys?.map((key) => ({
            id: String(key.id)
          })) ?? [];
      }
    }

    return ids
      .map((id) => found.get(id))
      .filter((product): product is Product => product !== undefined);
  }

  async updateImages(
    id: string,
    images: ProductImage[],
    options: UpdateImagesOptions
  ): Promise<Product> {
    const result = await this.doc
      .send(
        new UpdateCommand({
          TableName: this.table,
          Key: { id },
          UpdateExpression:
            'SET #images = :images, #version = :nextVersion, ' +
            '#updatedAt = :updatedAt, #updatedBy = :updatedBy',
          ConditionExpression:
            'attribute_exists(#id) AND ' + versionCondition() +
            ' AND attribute_not_exists(#purgeState)',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#images': 'images',
            '#version': 'version',
            '#updatedAt': 'updatedAt',
            '#updatedBy': 'updatedBy',
            '#purgeState': 'purgeState'
          },
          ExpressionAttributeValues: {
            ':images': images,
            ':nextVersion': options.expectedVersion + 1,
            ':expectedVersion': options.expectedVersion,
            ':zero': 0,
            ':updatedAt': options.updatedAt,
            ':updatedBy': options.updatedBy
          },
          ReturnValues: 'ALL_NEW'
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });

    // El parseo ocurre fuera del catch de envío: si falla, la escritura ya
    // está confirmada y se informa como ProductImagesCommittedError.
    return interpretUpdateResult(id, images, result);
  }

  async create(product: Product): Promise<Product> {
    await this.doc
      .send(
        new PutCommand({
          TableName: this.table,
          Item: toStoredProduct(product),
          ConditionExpression: 'attribute_not_exists(#id)',
          ExpressionAttributeNames: { '#id': 'id' }
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductAlreadyExistsError(product.id);
        }

        throw error;
      });

    return structuredClone(product);
  }

  async update(
    id: string,
    values: ProductUpdateValues,
    options: ProductMutationOptions
  ): Promise<Product> {
    const sets = [
      '#version = :nextVersion',
      '#updatedAt = :updatedAt',
      '#updatedBy = :updatedBy'
    ];
    const removes: string[] = [];
    const names: Record<string, string> = {
      '#id': 'id',
      '#version': 'version',
      '#isDeleted': 'isDeleted',
      '#purgeState': 'purgeState',
      '#updatedAt': 'updatedAt',
      '#updatedBy': 'updatedBy'
    };
    const attributeValues: Record<string, unknown> = {
      ':nextVersion': options.expectedVersion + 1,
      ':expectedVersion': options.expectedVersion,
      ':zero': 0,
      ':false': false,
      ':updatedAt': options.updatedAt,
      ':updatedBy': options.updatedBy
    };

    const setField = (field: keyof ProductUpdateValues, value: unknown): void => {
      names[`#${field}`] = field;
      attributeValues[`:${field}`] = value;
      sets.push(`#${field} = :${field}`);
    };

    if (values.name !== undefined) {
      setField('name', values.name);
    }

    if (values.brand !== undefined) {
      setField('brand', values.brand);
    }

    if (values.price !== undefined) {
      setField('price', values.price);
    }

    if (values.stock !== undefined) {
      setField('stock', values.stock);
    }

    if (values.description !== undefined) {
      setField('description', values.description);
    }

    if (values.keywords !== undefined) {
      setField('keywords', values.keywords);
    }

    if (values.specs !== undefined) {
      setField('specs', values.specs);
    }

    if (values.searchText !== undefined) {
      setField('searchText', values.searchText);
    }

    if (values.imageUrl === null) {
      names['#imageUrl'] = 'imageUrl';
      removes.push('#imageUrl');
    } else if (values.imageUrl !== undefined) {
      setField('imageUrl', values.imageUrl);
    }

    if (values.warranty === null) {
      names['#warranty'] = 'warranty';
      removes.push('#warranty');
    } else if (values.warranty !== undefined) {
      setField('warranty', values.warranty);
    }

    const updateExpression = [
      `SET ${sets.join(', ')}`,
      ...(removes.length > 0 ? [`REMOVE ${removes.join(', ')}`] : [])
    ].join(' ');

    const result = await this.doc
      .send(
        new UpdateCommand({
          TableName: this.table,
          Key: { id },
          UpdateExpression: updateExpression,
          ConditionExpression:
            'attribute_exists(#id) AND ' +
            versionCondition() +
            ' AND (attribute_not_exists(#isDeleted) OR #isDeleted = :false)' +
            ' AND attribute_not_exists(#purgeState)',
          ExpressionAttributeNames: names,
          ExpressionAttributeValues: attributeValues,
          ReturnValues: 'ALL_NEW'
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });

    return interpretMutationResult(id, 'actualización', result);
  }

  async softDelete(
    id: string,
    options: ProductDeleteOptions
  ): Promise<Product> {
    const result = await this.doc
      .send(
        new UpdateCommand({
          TableName: this.table,
          Key: { id },
          UpdateExpression:
            'SET #isDeleted = :true, #deletedAt = :deletedAt, ' +
            '#deletedBy = :deletedBy, #version = :nextVersion, ' +
            '#updatedAt = :updatedAt, #updatedBy = :updatedBy',
          ConditionExpression:
            'attribute_exists(#id) AND ' +
            versionCondition() +
            ' AND (attribute_not_exists(#isDeleted) OR #isDeleted = :false)' +
            ' AND attribute_not_exists(#purgeState)',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#isDeleted': 'isDeleted',
            '#deletedAt': 'deletedAt',
            '#deletedBy': 'deletedBy',
            '#version': 'version',
            '#updatedAt': 'updatedAt',
            '#updatedBy': 'updatedBy',
            '#purgeState': 'purgeState'
          },
          ExpressionAttributeValues: {
            ':true': true,
            ':false': false,
            ':zero': 0,
            ':deletedAt': options.deletedAt,
            ':deletedBy': options.deletedBy,
            ':nextVersion': options.expectedVersion + 1,
            ':expectedVersion': options.expectedVersion,
            ':updatedAt': options.updatedAt,
            ':updatedBy': options.updatedBy
          },
          ReturnValues: 'ALL_NEW'
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });

    return interpretMutationResult(id, 'baja lógica', result);
  }

  async restore(
    id: string,
    options: ProductMutationOptions
  ): Promise<Product> {
    const result = await this.doc
      .send(
        new UpdateCommand({
          TableName: this.table,
          Key: { id },
          UpdateExpression:
            'SET #isDeleted = :false, #version = :nextVersion, ' +
            '#updatedAt = :updatedAt, #updatedBy = :updatedBy ' +
            'REMOVE #deletedAt, #deletedBy',
          ConditionExpression:
            'attribute_exists(#id) AND ' +
            versionCondition() +
            ' AND #isDeleted = :true' +
            ' AND attribute_not_exists(#purgeState)',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#isDeleted': 'isDeleted',
            '#deletedAt': 'deletedAt',
            '#deletedBy': 'deletedBy',
            '#version': 'version',
            '#updatedAt': 'updatedAt',
            '#updatedBy': 'updatedBy',
            '#purgeState': 'purgeState'
          },
          ExpressionAttributeValues: {
            ':true': true,
            ':false': false,
            ':zero': 0,
            ':nextVersion': options.expectedVersion + 1,
            ':expectedVersion': options.expectedVersion,
            ':updatedAt': options.updatedAt,
            ':updatedBy': options.updatedBy
          },
          ReturnValues: 'ALL_NEW'
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });

    return interpretMutationResult(id, 'reactivación', result);
  }

  async claimPurge(
    id: string,
    options: ProductPurgeClaimOptions
  ): Promise<Product> {
    const result = await this.doc
      .send(
        new UpdateCommand({
          TableName: this.table,
          Key: { id },
          UpdateExpression:
            'SET #purgeState = :purging, #purgeRequestedAt = :now, ' +
            '#purgeRequestedBy = :actor, #version = :nextVersion, ' +
            '#updatedAt = :now, #updatedBy = :actor ' +
            'REMOVE #purgeError',
          ConditionExpression:
            'attribute_exists(#id) AND ' +
            versionCondition() +
            ' AND #isDeleted = :true' +
            ' AND (attribute_not_exists(#purgeState) OR ' +
            '#purgeState = :failed OR ' +
            '(#purgeState = :purging AND #purgeRequestedAt < :leaseCutoff))',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#isDeleted': 'isDeleted',
            '#purgeState': 'purgeState',
            '#purgeRequestedAt': 'purgeRequestedAt',
            '#purgeRequestedBy': 'purgeRequestedBy',
            '#purgeError': 'purgeError',
            '#version': 'version',
            '#updatedAt': 'updatedAt',
            '#updatedBy': 'updatedBy'
          },
          ExpressionAttributeValues: {
            ':true': true,
            ':zero': 0,
            ':purging': 'purging',
            ':failed': 'failed',
            ':leaseCutoff': options.leaseCutoff,
            ':now': options.updatedAt,
            ':actor': options.updatedBy,
            ':nextVersion': options.expectedVersion + 1,
            ':expectedVersion': options.expectedVersion
          },
          ReturnValues: 'ALL_NEW'
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });

    return interpretMutationResult(id, 'reclamación de purga', result);
  }

  async markPurgeFailed(
    id: string,
    options: ProductPurgeFailureOptions
  ): Promise<Product> {
    const result = await this.doc
      .send(
        new UpdateCommand({
          TableName: this.table,
          Key: { id },
          UpdateExpression:
            'SET #purgeState = :failed, #purgeError = :reason, ' +
            '#version = :nextVersion, #updatedAt = :updatedAt, ' +
            '#updatedBy = :updatedBy',
          ConditionExpression:
            'attribute_exists(#id) AND ' +
            versionCondition() +
            ' AND #isDeleted = :true AND #purgeState = :purging',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#isDeleted': 'isDeleted',
            '#purgeState': 'purgeState',
            '#purgeError': 'purgeError',
            '#version': 'version',
            '#updatedAt': 'updatedAt',
            '#updatedBy': 'updatedBy'
          },
          ExpressionAttributeValues: {
            ':true': true,
            ':zero': 0,
            ':purging': 'purging',
            ':failed': 'failed',
            ':reason': options.reason,
            ':nextVersion': options.expectedVersion + 1,
            ':expectedVersion': options.expectedVersion,
            ':updatedAt': options.updatedAt,
            ':updatedBy': options.updatedBy
          },
          ReturnValues: 'ALL_NEW'
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });

    return interpretMutationResult(id, 'fallo de purga', result);
  }

  async hardDelete(
    id: string,
    options: ProductMutationOptions
  ): Promise<void> {
    await this.doc
      .send(
        new DeleteCommand({
          TableName: this.table,
          Key: { id },
          ConditionExpression:
            'attribute_exists(#id) AND ' +
            versionCondition() +
            ' AND #isDeleted = :true AND #purgeState = :purging',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#isDeleted': 'isDeleted',
            '#purgeState': 'purgeState',
            '#version': 'version'
          },
          ExpressionAttributeValues: {
            ':true': true,
            ':zero': 0,
            ':purging': 'purging',
            ':expectedVersion': options.expectedVersion
          }
        })
      )
      .catch((error: unknown) => {
        if (isConditionalCheckFailed(error)) {
          throw new ProductVersionConflictError({
            definitelyNotCommitted: getAttempts(error) === 1
          });
        }

        throw error;
      });
  }

  async findStorageKeyReferences(
    storageKeys: string[],
    excludeProductId: string
  ): Promise<Map<string, string[]>> {
    const references = new Map<string, Set<string>>();
    const wanted = new Set(storageKeys.map(normalizeStorageKey));

    if (wanted.size === 0) {
      return new Map();
    }

    let exclusiveStartKey: Record<string, unknown> | undefined;

    do {
      const result = await this.doc.send(
        new ScanCommand({
          TableName: this.table,
          ProjectionExpression: '#id, #images',
          ExpressionAttributeNames: {
            '#id': 'id',
            '#images': 'images'
          },
          ...(exclusiveStartKey
            ? { ExclusiveStartKey: exclusiveStartKey }
            : {})
        })
      );

      for (const item of result.Items ?? []) {
        const productId = item.id;

        if (typeof productId !== 'string' || productId === excludeProductId) {
          continue;
        }

        const images = item.images;

        if (!Array.isArray(images)) {
          continue;
        }

        for (const image of images) {
          if (typeof image !== 'object' || image === null) {
            continue;
          }

          const storageKey = (image as { storageKey?: unknown }).storageKey;

          if (typeof storageKey !== 'string') {
            continue;
          }

          const normalized = normalizeStorageKey(storageKey);

          if (!wanted.has(normalized)) {
            continue;
          }

          const productIds = references.get(normalized) ?? new Set<string>();
          productIds.add(productId);
          references.set(normalized, productIds);
        }
      }

      exclusiveStartKey = result.LastEvaluatedKey;
    } while (exclusiveStartKey !== undefined);

    return new Map(
      [...references.entries()].map(([key, productIds]) => [
        key,
        [...productIds]
      ])
    );
  }

  async list(
    filters: ProductListFilters,
    options: ProductReadOptions = {}
  ): Promise<ProductPage> {
    let exclusiveStartKey = filters.cursor
      ? decodeCursor(filters.cursor)
      : undefined;
    const items: Product[] = [];
    const excludedIds = new Set(filters.excludedProductIds ?? []);
    const excludedBrands = new Set(
      (filters.excludedBrands ?? []).map((brand) => brand.toLowerCase())
    );
    const scope = options.scope ?? 'commercial';
    const includeDeleted = options.includeDeleted !== false;

    // H-01: el GSI no soporta lecturas fuertemente consistentes. Se rechaza
    // explícitamente en lugar de ignorar la opción solicitada.
    if (filters.category && options.consistentRead === true) {
      throw new StrongConsistencyUnsupportedError();
    }

    const consistentRead = options.consistentRead === true;

    // Se pide a DynamoDB exactamente lo que falta. Como el límite de DynamoDB
    // cuenta elementos evaluados (no coincidencias), se itera hasta reunir el
    // límite solicitado o agotar la tabla; así no se pierden coincidencias.
    while (items.length < filters.limit) {
      const remaining = filters.limit - items.length;
      const page = filters.category
        ? await this.queryPage(
            filters,
            remaining,
            exclusiveStartKey,
            scope,
            includeDeleted
          )
        : await this.scanPage(
            filters,
            remaining,
            exclusiveStartKey,
            scope,
            includeDeleted,
            consistentRead
          );

      for (const item of page.items) {
        const product = fromStoredItem(item);

        if (
          !excludedIds.has(product.id) &&
          !excludedBrands.has(product.brand.toLowerCase()) &&
          matchesSpecFilters(product, filters)
        ) {
          items.push(product);
        }
      }

      exclusiveStartKey = page.lastKey;

      if (!exclusiveStartKey) {
        break;
      }
    }

    return {
      items,
      ...(exclusiveStartKey
        ? { nextCursor: encodeCursor(exclusiveStartKey) }
        : {})
    };
  }

  private async queryPage(
    filters: ProductListFilters,
    limit: number,
    exclusiveStartKey: Record<string, unknown> | undefined,
    scope: ProductScope,
    includeDeleted: boolean
  ): Promise<{
    items: Record<string, unknown>[];
    lastKey?: Record<string, unknown>;
  }> {
    const keyParts = ['#category = :category'];
    const names: Record<string, string> = { '#category': 'category' };
    const values: Record<string, unknown> = {
      ':category': filters.category
    };

    // DynamoDB solo admite una condición por clave en
    // KeyConditionExpression. `price` es la clave de ordenación del GSI
    // `category-price-index`, así que un rango con ambos límites debe
    // expresarse con BETWEEN en lugar de dos comparaciones independientes.
    if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
      keyParts.push('#price BETWEEN :minPrice AND :maxPrice');
      names['#price'] = 'price';
      values[':minPrice'] = filters.minPrice;
      values[':maxPrice'] = filters.maxPrice;
    } else if (filters.minPrice !== undefined) {
      keyParts.push('#price >= :minPrice');
      names['#price'] = 'price';
      values[':minPrice'] = filters.minPrice;
    } else if (filters.maxPrice !== undefined) {
      keyParts.push('#price <= :maxPrice');
      names['#price'] = 'price';
      values[':maxPrice'] = filters.maxPrice;
    }

    const filter = buildFilter(filters, {
      includePrice: false,
      scope,
      includeDeleted
    });

    const input: QueryCommandInput = {
      TableName: this.table,
      IndexName: CATEGORY_INDEX,
      KeyConditionExpression: keyParts.join(' AND '),
      Limit: limit,
      ScanIndexForward: true,
      ExpressionAttributeNames: { ...names, ...filter.names },
      ExpressionAttributeValues: { ...values, ...filter.values },
      ...(filter.expression
        ? { FilterExpression: filter.expression }
        : {}),
      ...(exclusiveStartKey
        ? { ExclusiveStartKey: exclusiveStartKey }
        : {})
    };

    const result = await this.doc.send(new QueryCommand(input));

    return {
      items: result.Items ?? [],
      ...(result.LastEvaluatedKey
        ? { lastKey: result.LastEvaluatedKey }
        : {})
    };
  }

  private async scanPage(
    filters: ProductListFilters,
    limit: number,
    exclusiveStartKey: Record<string, unknown> | undefined,
    scope: ProductScope,
    includeDeleted: boolean,
    consistentRead: boolean
  ): Promise<{
    items: Record<string, unknown>[];
    lastKey?: Record<string, unknown>;
  }> {
    const filter = buildFilter(filters, {
      includePrice: true,
      scope,
      includeDeleted
    });

    const input: ScanCommandInput = {
      TableName: this.table,
      Limit: limit,
      // H-01: la lectura fuerte solo se envía al Scan sobre la tabla base.
      ...(consistentRead ? { ConsistentRead: true } : {}),
      ...(filter.expression
        ? { FilterExpression: filter.expression }
        : {}),
      ...(Object.keys(filter.names).length > 0
        ? { ExpressionAttributeNames: filter.names }
        : {}),
      ...(Object.keys(filter.values).length > 0
        ? { ExpressionAttributeValues: filter.values }
        : {}),
      ...(exclusiveStartKey
        ? { ExclusiveStartKey: exclusiveStartKey }
        : {})
    };

    const result = await this.doc.send(new ScanCommand(input));

    return {
      items: result.Items ?? [],
      ...(result.LastEvaluatedKey
        ? { lastKey: result.LastEvaluatedKey }
        : {})
    };
  }
}

export { toStoredProduct };
