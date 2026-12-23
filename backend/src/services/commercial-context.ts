import type { Product } from '../schemas/product.js';
import type { CustomerConstraints } from './commercial-constraints.js';
import type {
  CommercialContext,
  PresentedProduct
} from './conversation.store.js';

const REJECTION_PATTERN =
  /\b(no\s+me\s+(?:gusta|gustan|sirve|sirven|convence|convencen|interesa|interesan)|no\s+quiero|no\s+busco|no\s+me\s+quedo|descarta(?:me)?|esa\s+no|ese\s+no|esta\s+no|este\s+no|no,?\s+gracias)\b/;

const PRODUCT_REFERENCE_PATTERN = /\b(esa|ese|esta|este|eso)\b/;

const STOP_WORDS = new Set([
  'laptop',
  'laptops',
  'portatil',
  'portatiles',
  'monitor',
  'monitores',
  'producto',
  'productos',
  'modelo',
  'modelos',
  'equipo',
  'equipos',
  'quiero',
  'busco',
  'algo',
  'otra',
  'otro',
  'otras',
  'otros',
  'diferente',
  'distinto',
  'ademas',
  'para',
  'con',
  'sin',
  'por',
  'que',
  'los',
  'las',
  'del',
  'una',
  'uno'
]);

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function hasRejectionIntent(message: string): boolean {
  return REJECTION_PATTERN.test(normalize(message));
}

export type RejectionOutcome =
  | { kind: 'none' }
  | { kind: 'rejected'; productId: string }
  | { kind: 'ambiguous' };

function productMatchesReference(
  text: string,
  product: PresentedProduct
): boolean {
  if (text.includes(product.id.toLowerCase())) {
    return true;
  }

  const name = normalize(product.name);

  if (name.length > 0 && text.includes(name)) {
    return true;
  }

  const brand = normalize(product.brand);

  if (brand.length >= 3 && new RegExp(`\\b${escapeRegExp(brand)}\\b`).test(text)) {
    return true;
  }

  return name
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !STOP_WORDS.has(token))
    .some((token) => new RegExp(`\\b${escapeRegExp(token)}\\b`).test(text));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Reconoce un rechazo inequívoco sobre un producto ya presentado. Si la
 * referencia es ambigua, se debe pedir aclaración antes de excluir nada.
 */
export function detectRejection(
  message: string,
  presented: PresentedProduct[],
  options: { force?: boolean } = {}
): RejectionOutcome {
  if (!options.force && !hasRejectionIntent(message)) {
    return { kind: 'none' };
  }

  // Sin productos mostrados no hay nada que rechazar: un "no quiero un
  // monitor curvo" en el primer turno es una preferencia de búsqueda, no un
  // rechazo de catálogo.
  if (presented.length === 0) {
    return { kind: 'none' };
  }

  const text = normalize(message);
  const matched = presented.filter((product) =>
    productMatchesReference(text, product)
  );

  if (matched.length === 1) {
    return { kind: 'rejected', productId: matched[0]!.id };
  }

  if (matched.length > 1) {
    return { kind: 'ambiguous' };
  }

  // Sin referencia a un producto concreto solo se pide aclaración si el
  // mensaje es un rechazo breve ("no me gusta", "esa no") o usa un pronombre.
  const words = text.split(/\s+/).filter(Boolean).length;

  if (PRODUCT_REFERENCE_PATTERN.test(text) || words <= 4) {
    return { kind: 'ambiguous' };
  }

  return { kind: 'none' };
}

/**
 * Extrae marcas excluidas expresamente ("además de Lenovo", "que no sea
 * Lenovo", "sin Lenovo"). Solo devuelve términos con forma de marca.
 */
const NON_BRAND_TERMS = new Set([
  'repetir',
  'repite',
  'repitan',
  'repitas',
  'repetirlos',
  'repetirlas',
  'repetidos',
  'repetidas',
  'mostrar',
  'muestra',
  'muestres',
  'muestrame',
  'ensenar',
  'ensename',
  'ver',
  'tener',
  'traer',
  'buscar',
  'encontrar',
  'elegir',
  'seleccionar',
  'recomendar',
  'comprar',
  'incluir',
  'agregar',
  'anadir',
  'poner',
  'sacar',
  'opciones',
  'opcion',
  'marcas',
  'marca',
  'categorias',
  'categoria'
]);

export function extractBrandExclusions(
  message: string,
  presented: PresentedProduct[] = []
): string[] {
  const text = normalize(message);
  const excluded = new Set<string>();

  for (const match of text.matchAll(
    /\b(?:ademas\s+de|que\s+no\s+sea|excepto|salvo|distinto\s+a|sin)\s+([a-z0-9]+)\b/g
  )) {
    const term = match[1];

    if (
      term !== undefined &&
      term.length >= 3 &&
      !STOP_WORDS.has(term) &&
      !NON_BRAND_TERMS.has(term) &&
      !/^\d+$/.test(term)
    ) {
      excluded.add(term);
    }
  }

  for (const product of presented) {
    const brand = normalize(product.brand);

    if (
      brand.length >= 3 &&
      new RegExp(`\\b(?:ademas\\s+de|que\\s+no\\s+sea|excepto|salvo|sin)\\s+${escapeRegExp(brand)}\\b`).test(
        text
      )
    ) {
      excluded.add(brand);
    }
  }

  return [...excluded];
}

export function isExcluded(
  product: Product,
  rejectedProductIds: string[],
  excludedBrands: string[]
): boolean {
  return (
    rejectedProductIds.includes(product.id) ||
    excludedBrands.some(
      (brand) => brand.toLowerCase() === product.brand.toLowerCase()
    )
  );
}

/** Condiciones que las alternativas nunca pueden relajar. */
export function mandatoryConstraints(
  constraints: CustomerConstraints
): CustomerConstraints {
  const mandatory: CustomerConstraints = {};

  if (constraints.category !== undefined) {
    mandatory.category = constraints.category;
  }

  if (constraints.minPrice !== undefined) {
    mandatory.minPrice = constraints.minPrice;
  }

  if (constraints.maxPrice !== undefined) {
    mandatory.maxPrice = constraints.maxPrice;
  }

  if (constraints.availability !== undefined) {
    mandatory.availability = constraints.availability;
  }

  if (constraints.warranty !== undefined) {
    mandatory.warranty = constraints.warranty;
  }

  if (constraints.warrantyMonths !== undefined) {
    mandatory.warrantyMonths = constraints.warrantyMonths;
  }

  return mandatory;
}

export function addPresentedProducts(
  context: CommercialContext,
  products: Product[]
): void {
  const byId = new Map(
    context.presentedProducts.map((product) => [product.id, product])
  );

  for (const product of products) {
    byId.set(product.id, {
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category
    });
  }

  context.presentedProducts = [...byId.values()];
}

export function applyRejection(
  context: CommercialContext,
  productId: string
): void {
  if (!context.rejectedProductIds.includes(productId)) {
    context.rejectedProductIds.push(productId);
  }
}

export function applyBrandExclusions(
  context: CommercialContext,
  brands: string[]
): void {
  for (const brand of brands) {
    const normalized = brand.toLowerCase();

    if (
      !context.excludedBrands.some(
        (existing) => existing.toLowerCase() === normalized
      )
    ) {
      context.excludedBrands.push(brand);
    }
  }
}

function describeAvailability(
  availability: CommercialContext['availability']
): string | undefined {
  if (availability === 'inStock') {
    return 'solo productos disponibles (stock mayor que cero)';
  }

  if (availability === 'outOfStock') {
    return 'solo productos agotados (stock igual a cero)';
  }

  return undefined;
}

/**
 * Bloque determinista que se añade al system prompt. Refuerza en el modelo las
 * condiciones que el backend ya aplica; no sustituye la validación del backend.
 */
export function buildContextPrompt(
  context: CommercialContext,
  constraints: CustomerConstraints
): string {
  const lines: string[] = [];

  if (constraints.category !== undefined) {
    lines.push(`- Categoría obligatoria: ${constraints.category}.`);
  }

  if (constraints.minPrice !== undefined) {
    lines.push(`- Precio mínimo: ${constraints.minPrice} USD.`);
  }

  if (constraints.maxPrice !== undefined) {
    lines.push(`- Presupuesto máximo: ${constraints.maxPrice} USD.`);
  }

  if (constraints.minRamGb !== undefined) {
    lines.push(`- RAM mínima: ${constraints.minRamGb} GB.`);
  }

  if (constraints.maxRamGb !== undefined) {
    lines.push(`- RAM máxima: ${constraints.maxRamGb} GB.`);
  }

  if (constraints.cpu !== undefined) {
    lines.push(`- Procesador: ${constraints.cpu}.`);
  }

  if (constraints.screenInches !== undefined) {
    lines.push(`- Pulgadas: ${constraints.screenInches}.`);
  }

  if (constraints.curved !== undefined) {
    lines.push(
      `- Curvatura: ${constraints.curved ? 'monitor curvo' : 'monitor plano'}.`
    );
  }

  if (constraints.warranty === false) {
    lines.push('- Garantía: el producto no debe tener garantía registrada.');
  } else if (constraints.warrantyMonths !== undefined) {
    lines.push(
      `- Garantía exacta: ${constraints.warrantyMonths} meses.`
    );
  } else if (constraints.warranty === true) {
    lines.push('- Garantía: el producto debe tener cualquier garantía.');
  }

  const availability = describeAvailability(context.availability);

  if (availability !== undefined) {
    lines.push(`- Disponibilidad: ${availability}.`);
  }

  if (context.excludedBrands.length > 0) {
    lines.push(
      `- Marcas excluidas por el cliente: ${context.excludedBrands.join(', ')}.`
    );
  }

  if (context.rejectedProductIds.length > 0) {
    lines.push(
      `- No vuelvas a ofrecer estos productos rechazados: ${context.rejectedProductIds.join(', ')}.`
    );
  }

  if (lines.length === 0) {
    return '';
  }

  return `\n\nContexto comercial vigente de esta conversación (condiciones ya confirmadas; no las amplíes ni las sustituyas):\n${lines.join('\n')}`;
}
