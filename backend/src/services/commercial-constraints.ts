import {
  warrantyDurationMonths,
  type Category,
  type Product
} from '../schemas/product.js';
import type { SearchProductsArgs } from '../schemas/tools.js';

/**
 * Restricciones comerciales obligatorias de un turno.
 *
 * Se construyen a partir del mensaje del cliente y de la primera búsqueda
 * interpretada por el modelo. A partir de ese momento son inmutables: ninguna
 * ronda posterior puede ampliarlas ni sustituirlas.
 */
export interface CustomerConstraints {
  category?: Category;
  cpu?: string;
  minPrice?: number;
  maxPrice?: number;
  ramGb?: number;
  minRamGb?: number;
  maxRamGb?: number;
  screenInches?: number;
  curved?: boolean;
  /** `true`: con garantía; `false`: sin garantía; ausente: sin filtro. */
  warranty?: boolean;
  /** Duración exacta normalizada a meses. */
  warrantyMonths?: number;
  /** `inStock`: solo disponibles; `outOfStock`: solo agotados. */
  availability?: 'inStock' | 'outOfStock';
  /** IDs que no deben aparecer en búsquedas de alternativas. */
  excludedProductIds?: string[];
  /** Marcas excluidas expresamente por el cliente. */
  excludedBrands?: string[];
}

type RamConstraints = Pick<
  CustomerConstraints,
  'ramGb' | 'minRamGb' | 'maxRamGb'
>;

const MAX_PRICE_PATTERNS: RegExp[] = [
  /(?:precio\s+)?(?:maximo|max|hasta|no\s+mas\s+de|como\s+maximo|presupuesto(?:\s+maximo)?(?:\s+de)?|por\s+debajo\s+de|menos\s+de)(?:\s+de)?\s*(?:usd|us\$|\$)?\s*(\d{2,6})(?!\s*(?:gb|gigas?|ram|pulgadas?|hz|mhz))/,
  /(?:presupuesto)\s*(?:de|hasta)\s*(?:usd|us\$|\$)?\s*(\d{2,6})(?!\s*(?:gb|gigas?|ram|pulgadas?|hz|mhz))/
];

const MIN_PRICE_PATTERNS: RegExp[] = [
  /(?<!no\s)(?:precio\s+)?(?:minimo|min|desde|a\s+partir\s+de|por\s+encima\s+de|mas\s+de)(?:\s+de)?\s*(?:usd|us\$|\$)?\s*(\d{2,6})(?!\s*(?:gb|gigas?|ram|pulgadas?|hz|mhz))/
];

const CATEGORY_PATTERNS: Array<{
  category: Category;
  pattern: RegExp;
}> = [
  {
    category: 'laptop',
    pattern: /\b(laptop|laptops|portatil|portatiles|notebook|notebooks)\b/
  },
  {
    category: 'monitor',
    pattern: /\b(monitor|monitores)\b/
  },
  {
    category: 'peripheral',
    pattern:
      /\b(teclado|teclados|mouse|raton|ratones|auricular|auriculares|headset|periferico|perifericos)\b/
  },
  {
    category: 'component',
    pattern: /\b(ssd|nvme|disco\s+duro|discos\s+duros|componente|componentes)\b/
  }
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function firstCaptured(
  text: string,
  patterns: RegExp[]
): number | undefined {
  for (const pattern of patterns) {
    const match = pattern.exec(text);

    if (match?.[1]) {
      const value = Number(match[1]);

      if (Number.isFinite(value)) {
        return value;
      }
    }
  }

  return undefined;
}

function maxDefined(
  left: number | undefined,
  right: number | undefined
): number | undefined {
  if (left === undefined) {
    return right;
  }

  if (right === undefined) {
    return left;
  }

  return Math.max(left, right);
}

function minDefined(
  left: number | undefined,
  right: number | undefined
): number | undefined {
  if (left === undefined) {
    return right;
  }

  if (right === undefined) {
    return left;
  }

  return Math.min(left, right);
}

function extractCategory(text: string): Category | undefined {
  const found = new Set<Category>();

  for (const entry of CATEGORY_PATTERNS) {
    if (entry.pattern.test(text)) {
      found.add(entry.category);
    }
  }

  return found.size === 1 ? [...found][0] : undefined;
}

function extractCpu(text: string): string | undefined {
  const found = new Set<string>();

  for (const match of text.matchAll(/ryzen\s*([3579])\b/g)) {
    if (match[1]) {
      found.add(`Ryzen ${match[1]}`);
    }
  }

  for (const match of text.matchAll(/(?:intel\s+)?core\s*i([3579])\b/g)) {
    if (match[1]) {
      found.add(`Core i${match[1]}`);
    }
  }

  for (const match of text.matchAll(/\bi([3579])[-\s]?\d{4,5}\b/g)) {
    if (match[1]) {
      found.add(`Core i${match[1]}`);
    }
  }

  return found.size === 1 ? [...found][0] : undefined;
}

const CURVED_TERMS = /\b(curv[oa]s?|curvatur[ae]s?)\b/g;
const FLAT_TERMS = /\b(plan[oa]s?|flat)\b/g;

const NEGATION_WORDS = new Set([
  'no',
  'sin',
  'ni',
  'nada',
  'ningun',
  'ninguna',
  'ninguno',
  'tampoco',
  'excepto',
  'salvo',
  'evitar',
  'evita',
  'descartar',
  'descarta'
]);

/**
 * Indica si la mención que empieza en `index` está negada por alguna de las
 * palabras inmediatamente anteriores. La ventana es corta a propósito: evita
 * que un "no" lejano (de otra cláusula) marque una preferencia positiva.
 */
function isNegatedMention(text: string, index: number): boolean {
  const words = text
    .slice(0, index)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return words
    .slice(-6)
    .some((word) => NEGATION_WORDS.has(word.replace(/[^\p{L}]/gu, '')));
}

function mentionsTerm(
  text: string,
  pattern: RegExp
): { mentioned: boolean; positive: boolean } {
  let mentioned = false;
  let positive = false;

  for (const match of text.matchAll(pattern)) {
    mentioned = true;

    if (!isNegatedMention(text, match.index ?? 0)) {
      positive = true;
    }
  }

  return { mentioned, positive };
}

/**
 * Interpreta la intención de curvatura sin inventar una preferencia.
 *
 * - Solo "curvo" => true; solo "plano" => false.
 * - Ambas opciones, ninguna, o únicamente menciones negadas => sin restricción.
 */
function extractCurved(text: string): boolean | undefined {
  const curved = mentionsTerm(text, CURVED_TERMS);
  const flat = mentionsTerm(text, FLAT_TERMS);

  if (curved.positive === flat.positive) {
    return undefined;
  }

  return curved.positive;
}

function extractRamConstraints(text: string): RamConstraints {
  const range = /(?:entre|de)\s*(\d{1,3})\s*(?:y|a)\s*(\d{1,3})\s*gb/.exec(
    text
  );

  if (range?.[1] && range[2]) {
    const low = Number(range[1]);
    const high = Number(range[2]);

    if (
      Number.isInteger(low) &&
      Number.isInteger(high) &&
      low >= 4 &&
      high <= 128 &&
      low <= high
    ) {
      return { minRamGb: low, maxRamGb: high };
    }
  }

  const result: RamConstraints = {};
  const mentions = /(\d{1,3})\s*gb\b/g;
  const laptopContext = /\b(laptop|portatil|notebook)\b/.test(text);
  let match: RegExpExecArray | null;

  while ((match = mentions.exec(text)) !== null) {
    const raw = match[1];

    if (!raw) {
      continue;
    }

    const value = Number(raw);

    if (!Number.isInteger(value) || value < 1 || value > 128) {
      continue;
    }

    const before = text.slice(Math.max(0, match.index - 50), match.index);
    const after = text.slice(
      match.index + match[0].length,
      match.index + match[0].length + 50
    );
    const context = `${before} ${after}`;
    const isStorage = /(ssd|nvme|hdd|emmc|disco|almacenamiento)/.test(
      context
    );
    const isGpu = /(gddr|vram|grafica|graficos|rtx|gtx|radeon)/.test(
      context
    );
    const isScreen = /(pulgadas?|pantalla|hz|mhz)/.test(context);
    const isRamWord = /(ram|memoria)/.test(context);

    if (isStorage || isGpu || isScreen) {
      continue;
    }

    if (!isRamWord && !laptopContext) {
      continue;
    }

    if (
      /(maximo|max|hasta|no\s+mas\s+de|como\s+maximo)(?:\s+de)?\s*$/.test(
        before
      )
    ) {
      result.maxRamGb =
        result.maxRamGb === undefined
          ? value
          : Math.min(result.maxRamGb, value);
    } else {
      // "16 GB de RAM" o "al menos 16 GB" se interpretan como mínimo.
      result.minRamGb =
        result.minRamGb === undefined
          ? value
          : Math.max(result.minRamGb, value);
    }
  }

  return result;
}

const WARRANTY_DURATION_PATTERNS: RegExp[] = [
  /\b(\d{1,3})\s*(mes|meses|ano|anos)\s+de\s+garantia\b/,
  /\bgarantia\s+de\s+(\d{1,3})\s*(mes|meses|ano|anos)\b/
];

const WARRANTY_NONE_PATTERN =
  /\bsin\s+garantia\b|\bno\s+(?:tengan?|tiene|tienen|con|incluye|incluyen)\s+(?:una\s+)?garantia\b/;

const WARRANTY_ANY_PATTERN =
  /\b(?:con|tengan?|tiene|tienen|incluye|incluyen)\s+(?:una\s+)?garantia\b/;

/** Reconoce un filtro de garantía sin inventar duración cuando no se indicó. */
function extractWarranty(text: string): Pick<
  CustomerConstraints,
  'warranty' | 'warrantyMonths'
> {
  if (WARRANTY_NONE_PATTERN.test(text)) {
    return { warranty: false };
  }

  for (const pattern of WARRANTY_DURATION_PATTERNS) {
    const match = pattern.exec(text);

    if (match?.[1] && match[2]) {
      const duration = Number(match[1]);
      const unit = match[2];
      const months = /\banos?\b/.test(unit) ? duration * 12 : duration;

      if (Number.isFinite(months) && months > 0) {
        return { warranty: true, warrantyMonths: months };
      }
    }
  }

  if (WARRANTY_ANY_PATTERN.test(text)) {
    return { warranty: true };
  }

  return {};
}

/**
 * Extrae restricciones explícitas del mensaje del cliente. Es deliberadamente
 * conservador: solo reconoce patrones claros. Ante ambigüedad no inventa una
 * restricción; el modelo completa la interpretación y el backend la valida.
 */
export function extractMessageConstraints(
  message: string
): CustomerConstraints {
  const text = normalizeText(message);
  const category = extractCategory(text);
  const cpu = extractCpu(text);
  const curved = extractCurved(text);
  const maxPrice = firstCaptured(text, MAX_PRICE_PATTERNS);
  const minPrice = firstCaptured(text, MIN_PRICE_PATTERNS);
  const ram = extractRamConstraints(text);
  const warranty = extractWarranty(text);

  const constraints: CustomerConstraints = {};

  if (category !== undefined) {
    constraints.category = category;
  }

  if (cpu !== undefined) {
    constraints.cpu = cpu;
  }
  
  if (curved !== undefined && (category === undefined || category === 'monitor')) {
    constraints.curved = curved;
  }

  if (minPrice !== undefined) {
    constraints.minPrice = minPrice;
  }

  if (maxPrice !== undefined) {
    constraints.maxPrice = maxPrice;
  }

  if (ram.minRamGb !== undefined) {
    constraints.minRamGb = ram.minRamGb;
  }

  if (ram.maxRamGb !== undefined) {
    constraints.maxRamGb = ram.maxRamGb;
  }

  if (warranty.warranty !== undefined) {
    constraints.warranty = warranty.warranty;
  }

  if (warranty.warrantyMonths !== undefined) {
    constraints.warrantyMonths = warranty.warrantyMonths;
  }

  return constraints;
}

/**
 * Disponibilidad pedida expresamente por el cliente.
 *
 * - "solo disponibles" / "en stock" / "que tengan stock" => `inStock`.
 * - "agotados" / "sin stock" / "no disponibles" => `outOfStock`.
 * - Sin mención clara => `undefined` (se incluyen ambos estados).
 */
export function extractAvailability(
  message: string
): 'inStock' | 'outOfStock' | undefined {
  const text = normalizeText(message);

  if (
    /\b(agotad[oa]s?|sin\s+stock|sin\s+existencias?|no\s+disponibles?|fuera\s+de\s+stock|no\s+hay\s+stock)\b/.test(
      text
    )
  ) {
    return 'outOfStock';
  }

  if (
    /\b(solo|solamente|unicamente)\b[^.]{0,40}\b(disponibles?|stock|existencias?)\b/.test(
      text
    )
  ) {
    return 'inStock';
  }

  if (
    /\b(que\s+)?(tengan?|tiene|hay)\s+stock\b|\bcon\s+stock\b|\ben\s+stock\b|\ben\s+existencia\b|\bdisponibles?\b/.test(
      text
    )
  ) {
    return 'inStock';
  }

  return undefined;
}

/** Condiciones que el cliente pide eliminar expresamente en este turno. */
export interface ConstraintRemovals {
  all: boolean;
  category: boolean;
  price: boolean;
  cpu: boolean;
  ram: boolean;
  screenInches: boolean;
  curved: boolean;
}

const REMOVE_VERB =
  '(?:olvida(?:te)?(?:\\s+de)?|quita(?:me)?|elimina(?:me)?|ignora|descarta(?:me)?|borra|sin)';

function removalPattern(fields: string): RegExp {
  return new RegExp(
    `\\b${REMOVE_VERB}\\s+(?:el\\s+|la\\s+|los\\s+|las\\s+)?(?:filtro\\s+de\\s+)?(?:${fields})\\b`
  );
}

/**
 * Reconoce frases de eliminación explícita ("olvida el presupuesto",
 * "quita el filtro de RAM", "cualquier precio"). No reconoce ambigüedades.
 */
export function extractConstraintRemovals(
  message: string
): ConstraintRemovals {
  const text = normalizeText(message);

  return {
    all:
      /\b(?:olvida(?:te)?|quita|elimina|ignora|descarta|borra)\s+(?:todas?\s+)?(?:las?\s+)?(?:restricciones|filtros|condiciones)\b|\bsin\s+restricciones\b/.test(
        text
      ),
    category:
      removalPattern('categoria|tipo')?.test(text) === true ||
      /\bcualquier\s+categoria\b/.test(text),
    price:
      removalPattern('presupuesto|precio|limite|tope|maximo|minimo')?.test(
        text
      ) === true ||
      /\bcualquier\s+precio\b|\bno\s+importa\s+(?:el\s+)?(?:precio|presupuesto)\b|\bsin\s+(?:limite|tope)(?:\s+de)?\s*(?:precio|presupuesto)?\b/.test(
        text
      ),
    cpu: removalPattern('cpu|procesador')?.test(text) === true,
    ram:
      removalPattern('ram|memoria')?.test(text) === true ||
      /\bsin\s+(?:limite|tope|minimo|maximo)(?:\s+de)?\s*(?:ram|memoria)\b/.test(
        text
      ),
    screenInches:
      removalPattern('pulgadas|pantalla|tamano')?.test(text) === true,
    curved:
      removalPattern('curvatura|curvo|curva|planos?')?.test(text) === true
  };
}

/** Aplica eliminaciones expresas sobre las restricciones persistidas. */
export function applyConstraintRemovals(
  constraints: CustomerConstraints,
  removals: ConstraintRemovals
): CustomerConstraints {
  if (removals.all) {
    return {};
  }

  const next: CustomerConstraints = { ...constraints };

  if (removals.category) {
    delete next.category;
  }

  if (removals.price) {
    delete next.minPrice;
    delete next.maxPrice;
  }

  if (removals.cpu) {
    delete next.cpu;
  }

  if (removals.ram) {
    delete next.ramGb;
    delete next.minRamGb;
    delete next.maxRamGb;
  }

  if (removals.screenInches) {
    delete next.screenInches;
  }

  if (removals.curved) {
    delete next.curved;
  }

  return next;
}

/**
 * Las restricciones expresas del cliente sustituyen a las persistidas. Si
 * cambia la categoría, se descartan las condiciones específicas de la anterior.
 */
export function applyAuthoritativeConstraints(
  base: CustomerConstraints,
  explicit: CustomerConstraints
): CustomerConstraints {
  const next: CustomerConstraints = { ...base };

  if (
    explicit.category !== undefined &&
    base.category !== undefined &&
    explicit.category !== base.category
  ) {
    delete next.cpu;
    delete next.ramGb;
    delete next.minRamGb;
    delete next.maxRamGb;
    delete next.screenInches;
    delete next.curved;
  }

  if (explicit.category !== undefined) {
    next.category = explicit.category;
  }

  if (explicit.cpu !== undefined) {
    next.cpu = explicit.cpu;
  }

  if (explicit.minPrice !== undefined) {
    next.minPrice = explicit.minPrice;
  }

  if (explicit.maxPrice !== undefined) {
    next.maxPrice = explicit.maxPrice;
  }

  if (explicit.ramGb !== undefined) {
    next.ramGb = explicit.ramGb;
  }

  if (explicit.minRamGb !== undefined) {
    next.minRamGb = explicit.minRamGb;
  }

  if (explicit.maxRamGb !== undefined) {
    next.maxRamGb = explicit.maxRamGb;
  }

  if (explicit.screenInches !== undefined) {
    next.screenInches = explicit.screenInches;
  }

  if (explicit.curved !== undefined) {
    next.curved = explicit.curved;
  }

  if (explicit.warranty !== undefined) {
    next.warranty = explicit.warranty;
  }

  if (explicit.warrantyMonths !== undefined) {
    next.warrantyMonths = explicit.warrantyMonths;
    next.warranty = true;
  }

  if (explicit.warranty === true && explicit.warrantyMonths === undefined) {
    delete next.warrantyMonths;
  }

  if (next.warranty === false) {
    delete next.warrantyMonths;
  }

  if (
    next.ramGb !== undefined &&
    ((next.minRamGb !== undefined && next.ramGb < next.minRamGb) ||
      (next.maxRamGb !== undefined && next.ramGb > next.maxRamGb))
  ) {
    delete next.ramGb;
  }

  if (next.category !== undefined && next.category !== 'monitor') {
    delete next.curved;
  }

  return next;
}

export function constraintsFromSearchArgs(
  args: SearchProductsArgs
): CustomerConstraints {
  const constraints: CustomerConstraints = {};

  if (args.category !== undefined) {
    constraints.category = args.category;
  }

  if (args.cpu !== undefined) {
    constraints.cpu = args.cpu;
  }

  if (args.minPrice !== undefined) {
    constraints.minPrice = args.minPrice;
  }

  if (args.maxPrice !== undefined) {
    constraints.maxPrice = args.maxPrice;
  }

  if (args.ramGb !== undefined) {
    constraints.ramGb = args.ramGb;
  }

  if (args.minRamGb !== undefined) {
    constraints.minRamGb = args.minRamGb;
  }

  if (args.maxRamGb !== undefined) {
    constraints.maxRamGb = args.maxRamGb;
  }

  if (args.screenInches !== undefined) {
    constraints.screenInches = args.screenInches;
  }
  if (args.curved !== undefined) {
  constraints.curved = args.curved;
}

  if (args.warranty !== undefined) {
    constraints.warranty = args.warranty === 'any';
  }

  if (args.warrantyMonths !== undefined) {
    constraints.warranty = true;
    constraints.warrantyMonths = args.warrantyMonths;
  }

  return constraints;
}

function mergeRam(
  primary: CustomerConstraints,
  secondary: CustomerConstraints
): RamConstraints {
  const minRamGb = maxDefined(primary.minRamGb, secondary.minRamGb);
  const maxRamGb = minDefined(primary.maxRamGb, secondary.maxRamGb);
  let ramGb = primary.ramGb ?? secondary.ramGb;

  if (
    ramGb !== undefined &&
    ((minRamGb !== undefined && ramGb < minRamGb) ||
      (maxRamGb !== undefined && ramGb > maxRamGb))
  ) {
    ramGb = undefined;
  }

  const result: RamConstraints = {};

  if (ramGb !== undefined) {
    result.ramGb = ramGb;
  }

  if (minRamGb !== undefined) {
    result.minRamGb = minRamGb;
  }

  if (maxRamGb !== undefined) {
    result.maxRamGb = maxRamGb;
  }

  return result;
}

/**
 * Combina dos conjuntos de restricciones quedándose siempre con la versión
 * más estricta. `primary` tiene prioridad para categoría y CPU (son las
 * palabras del cliente); los rangos numéricos se intersectan.
 */
export function mergeConstraints(
  primary: CustomerConstraints,
  secondary: CustomerConstraints
): CustomerConstraints {
  const category = primary.category ?? secondary.category;
  const cpu = primary.cpu ?? secondary.cpu;
  const minPrice = maxDefined(primary.minPrice, secondary.minPrice);
  const maxPrice = minDefined(primary.maxPrice, secondary.maxPrice);
  const screenInches = primary.screenInches ?? secondary.screenInches;
  const curved =
    category === undefined || category === 'monitor'
      ? primary.curved ?? secondary.curved
      : undefined;
  const warranty = primary.warranty ?? secondary.warranty;
  const warrantyMonths =
    warranty === false
      ? undefined
      : primary.warranty === true && primary.warrantyMonths === undefined
        ? undefined
        : primary.warrantyMonths ?? secondary.warrantyMonths;
  const ram = mergeRam(primary, secondary);

  const merged: CustomerConstraints = {};

  if (category !== undefined) {
    merged.category = category;
  }

  if (cpu !== undefined) {
    merged.cpu = cpu;
  }

  if (minPrice !== undefined) {
    merged.minPrice = minPrice;
  }

  if (maxPrice !== undefined) {
    merged.maxPrice = maxPrice;
  }

  if (screenInches !== undefined) {
    merged.screenInches = screenInches;
  }

  if (curved !== undefined) {
  merged.curved = curved;
}

  if (warranty !== undefined) {
    merged.warranty = warranty;
  }

  if (warrantyMonths !== undefined) {
    merged.warrantyMonths = warrantyMonths;
  }

  if (ram.ramGb !== undefined) {
    merged.ramGb = ram.ramGb;
  }

  if (ram.minRamGb !== undefined) {
    merged.minRamGb = ram.minRamGb;
  }

  if (ram.maxRamGb !== undefined) {
    merged.maxRamGb = ram.maxRamGb;
  }

  return merged;
}

/**
 * Resuelve las restricciones efectivas del turno combinando, en este orden de
 * autoridad:
 *
 * 1. Restricciones expresas del cliente en el mensaje actual.
 * 2. Restricciones persistidas de turnos anteriores.
 * 3. Argumentos propuestos por el modelo.
 *
 * El modelo puede estrechar rangos numéricos, pero no puede anular una
 * sustitución o eliminación expresa del cliente. Las condiciones categóricas
 * (categoría, CPU, pulgadas, curvatura) siempre las decide el cliente.
 */
export function resolveTurnConstraints(
  persisted: CustomerConstraints,
  explicit: CustomerConstraints,
  removals: ConstraintRemovals,
  model: CustomerConstraints
): CustomerConstraints {
  const base = applyConstraintRemovals(persisted, removals);

  // Una mención explícita de RAM reemplaza el rango anterior: el cliente está
  // corrigiendo la condición, no añadiendo otra. El modelo no puede devolver
  // el valor viejo porque aquí la RAM ya es una condición del cliente.
  const explicitRam =
    explicit.ramGb !== undefined ||
    explicit.minRamGb !== undefined ||
    explicit.maxRamGb !== undefined;

  if (explicitRam) {
    delete base.ramGb;
    delete base.minRamGb;
    delete base.maxRamGb;
  }

  const continuity = applyAuthoritativeConstraints(base, explicit);

  // Al cambiar de categoría se descartan las condiciones específicas de la
  // anterior. El modelo tampoco puede reintroducirlas desde su contexto viejo.
  const categoryChanged =
    explicit.category !== undefined &&
    persisted.category !== undefined &&
    explicit.category !== persisted.category;

  // Categoría y CPU solo las decide el cliente. El modelo puede proponerlas si
  // el cliente no dijo nada, pero nunca sustituirlas.
  const category = continuity.category ?? model.category;
  const cpu =
    continuity.cpu ?? (categoryChanged ? undefined : model.cpu);
  const screenInches =
    continuity.screenInches ??
    (categoryChanged ? undefined : model.screenInches);
  const curved =
    category === undefined || category === 'monitor'
      ? continuity.curved ??
        (categoryChanged ? undefined : model.curved)
      : undefined;

  // Un presupuesto expreso en este turno sustituye al anterior. Si venía
  // cambiado, el modelo no puede reintroducir el valor viejo.
  const priceChanged =
    removals.price ||
    (explicit.minPrice !== undefined &&
      persisted.minPrice !== undefined &&
      explicit.minPrice !== persisted.minPrice) ||
    (explicit.maxPrice !== undefined &&
      persisted.maxPrice !== undefined &&
      explicit.maxPrice !== persisted.maxPrice);

  const minPrice = priceChanged
    ? continuity.minPrice
    : maxDefined(continuity.minPrice, model.minPrice);
  const maxPrice = priceChanged
    ? continuity.maxPrice
    : minDefined(continuity.maxPrice, model.maxPrice);

  const minRamGb = explicitRam
    ? explicit.minRamGb
    : maxDefined(
        continuity.minRamGb,
        categoryChanged ? undefined : model.minRamGb
      );
  const maxRamGb = explicitRam
    ? explicit.maxRamGb
    : minDefined(
        continuity.maxRamGb,
        categoryChanged ? undefined : model.maxRamGb
      );
  const ramGb = explicitRam
    ? explicit.ramGb
    : continuity.ramGb ?? (categoryChanged ? undefined : model.ramGb);

  const resolved: CustomerConstraints = { ...continuity };

  if (category !== undefined) {
    resolved.category = category;
  } else {
    delete resolved.category;
  }

  if (cpu !== undefined) {
    resolved.cpu = cpu;
  } else {
    delete resolved.cpu;
  }

  if (screenInches !== undefined) {
    resolved.screenInches = screenInches;
  } else {
    delete resolved.screenInches;
  }

  if (curved !== undefined) {
    resolved.curved = curved;
  } else {
    delete resolved.curved;
  }

  if (minPrice !== undefined) {
    resolved.minPrice = minPrice;
  } else {
    delete resolved.minPrice;
  }

  if (maxPrice !== undefined) {
    resolved.maxPrice = maxPrice;
  } else {
    delete resolved.maxPrice;
  }

  if (minRamGb !== undefined) {
    resolved.minRamGb = minRamGb;
  } else {
    delete resolved.minRamGb;
  }

  if (maxRamGb !== undefined) {
    resolved.maxRamGb = maxRamGb;
  } else {
    delete resolved.maxRamGb;
  }

  if (ramGb !== undefined) {
    resolved.ramGb = ramGb;
  } else {
    delete resolved.ramGb;
  }

  if (
    resolved.ramGb !== undefined &&
    ((resolved.minRamGb !== undefined && resolved.ramGb < resolved.minRamGb) ||
      (resolved.maxRamGb !== undefined && resolved.ramGb > resolved.maxRamGb))
  ) {
    delete resolved.ramGb;
  }

  if (resolved.category !== undefined && resolved.category !== 'monitor') {
    delete resolved.curved;
  }

  return resolved;
}


/**
 * Reescribe los argumentos de `search_products` para que respeten las
 * restricciones efectivas del turno. El modelo ya fue incorporado en
 * `resolveTurnConstraints`; aquí la restricción resuelta es autoritativa y no
 * se vuelve a mezclar con los argumentos del modelo.
 *
 * TECHSTORE-PRODUCT-LIFECYCLE-01: las búsquedas genéricas incluyen productos
 * activos con stock cero. El estado comercial se decide por `isDeleted`
 * (scope del repositorio), no por el stock; las tarjetas muestran `inStock`
 * para que el cliente vea si está agotado.
 */
export function enforceSearchArgs(
  args: SearchProductsArgs,
  constraints: CustomerConstraints
): SearchProductsArgs {
  const category = constraints.category;
  const cpu = constraints.cpu;
  const minPrice = constraints.minPrice;
  const maxPrice = constraints.maxPrice;
  const minRamGb = constraints.minRamGb;
  const maxRamGb = constraints.maxRamGb;
  const screenInches = constraints.screenInches;
  const curved =
    category === undefined || category === 'monitor'
      ? constraints.curved
      : undefined;
  let ramGb = constraints.ramGb;

  if (
    ramGb !== undefined &&
    ((minRamGb !== undefined && ramGb < minRamGb) ||
      (maxRamGb !== undefined && ramGb > maxRamGb))
  ) {
    ramGb = undefined;
  }

  const availability = constraints.availability;
  const inStockOnly = availability === 'inStock';
  const outOfStockOnly = availability === 'outOfStock';

  const effective: SearchProductsArgs = {
    inStockOnly,
    limit: args.limit
  };

  if (outOfStockOnly) {
    effective.outOfStockOnly = true;
  }

  if (category !== undefined) {
    effective.category = category;
  }

  if (args.query !== undefined) {
    effective.query = args.query;
  }

  if (cpu !== undefined) {
    effective.cpu = cpu;
  }

  if (ramGb !== undefined) {
    effective.ramGb = ramGb;
  }

  if (minRamGb !== undefined) {
    effective.minRamGb = minRamGb;
  }

  if (maxRamGb !== undefined) {
    effective.maxRamGb = maxRamGb;
  }

  if (screenInches !== undefined) {
    effective.screenInches = screenInches;
  }

  if (curved !== undefined) {
  effective.curved = curved;
}

  if (constraints.warranty !== undefined) {
    effective.warranty = constraints.warranty ? 'any' : 'none';
  }

  if (constraints.warrantyMonths !== undefined) {
    effective.warrantyMonths = constraints.warrantyMonths;
  }

  if (minPrice !== undefined) {
    effective.minPrice = minPrice;
  }

  if (maxPrice !== undefined) {
    effective.maxPrice = maxPrice;
  }

  return effective;
}

export interface ProductValidation {
  ok: boolean;
  violations: string[];
}

/**
 * Validación determinista e independiente del modelo. Se aplica a cada
 * producto antes de publicarlo como coincidencia.
 */
export function validateProductAgainstConstraints(
  product: Product,
  constraints: CustomerConstraints
): ProductValidation {
  const violations: string[] = [];
  const specs = product.specs as Record<string, unknown>;

  if (
    constraints.category !== undefined &&
    product.category !== constraints.category
  ) {
    violations.push('category');
  }

  if (
    constraints.minPrice !== undefined &&
    product.price < constraints.minPrice
  ) {
    violations.push('minPrice');
  }

  if (
    constraints.maxPrice !== undefined &&
    product.price > constraints.maxPrice
  ) {
    violations.push('maxPrice');
  }

  const ram = specs.ramGb;

  if (constraints.ramGb !== undefined && ram !== constraints.ramGb) {
    violations.push('ramGb');
  }

  if (
    constraints.minRamGb !== undefined &&
    (typeof ram !== 'number' || ram < constraints.minRamGb)
  ) {
    violations.push('minRamGb');
  }

  if (
    constraints.maxRamGb !== undefined &&
    (typeof ram !== 'number' || ram > constraints.maxRamGb)
  ) {
    violations.push('maxRamGb');
  }

  if (constraints.cpu !== undefined) {
    const cpu = specs.cpu;

    if (
      typeof cpu !== 'string' ||
      !cpu.toLowerCase().includes(constraints.cpu.toLowerCase())
    ) {
      violations.push('cpu');
    }
  }

  if (
    constraints.screenInches !== undefined &&
    specs.screenInches !== constraints.screenInches
  ) {
    violations.push('screenInches');
  }

if (
  constraints.curved !== undefined &&
  specs.curved !== constraints.curved
) {
  violations.push('curved');
}

  if (constraints.warranty === true && product.warranty === undefined) {
    violations.push('warranty');
  }

  if (constraints.warranty === false && product.warranty !== undefined) {
    violations.push('warranty');
  }

  if (
    constraints.warrantyMonths !== undefined &&
    warrantyDurationMonths(product.warranty) !== constraints.warrantyMonths
  ) {
    violations.push('warrantyMonths');
  }

  // El stock ya no invalida una coincidencia: un producto activo con stock
  // cero se muestra como agotado, no se oculta. La inactividad se filtra en
  // el repositorio mediante el scope comercial.
  return { ok: violations.length === 0, violations };
}

/**
 * Intención de recibir productos que no se hayan presentado todavía.
 *
 * Es deliberadamente independiente de `hasAlternativeIntent`: pedir «otras
 * laptops» no autoriza a relajar presupuesto, RAM, disponibilidad ni ninguna
 * otra condición del cliente.
 */
const DIFFERENT_PRODUCTS_PATTERNS: RegExp[] = [
  /\b(?:otras?|otros?)\s+(?:opcion(?:es)?|productos?|modelos?|equipos?|laptops?|portatiles?|notebooks?|monitores?|perifericos?|componentes?)\b/,
  /\b(?:productos?|opciones?|modelos?|equipos?|laptops?|portatiles?|notebooks?|monitores?|perifericos?|componentes?)\s+(?:diferentes?|distint[oa]s?)\b/,
  /\b(?:sin|no)\s+repetir\b/,
  /\bque\s+no\s+se\s+repitan\b/,
  /\bque\s+no\s+sean\s+(?:los\s+mismos|las\s+mismas)\b/,
  /\bno\s+(?:me\s+)?(?:quiero|busco|muestres|muestra|ofrezcas|ofrece)\s+(?:los\s+mismos|las\s+mismas)\b/,
  /\b(?:diferentes?|distint[oa]s?)\s+(?:a|de)\s+(?:las?|los?)\s+anteriores\b/
];

export function hasDifferentProductsIntent(message: string): boolean {
  const text = normalizeText(message);

  return DIFFERENT_PRODUCTS_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Intención expresa de aceptar alternativas que no cumplan todos los criterios.
 * No incluye «otras» o «distintas»: esas expresiones piden productos nuevos,
 * pero no autorizan a relajar condiciones comerciales.
 */
export function hasAlternativeIntent(message: string): boolean {
  return /\b(alternativ\w*|parecid\w*|simil\w*|menos\s+exigente|flexibil\w*|ampli\w*)\b/.test(
    normalizeText(message)
  );
}
