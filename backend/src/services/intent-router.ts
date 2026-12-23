import { AppError } from '../errors.js';
import type {
  LlmCallOptions,
  LlmClient,
  LlmCompletion,
  LlmMessage
} from '../ai/deepseek.js';
import {
  extractAvailability,
  extractMessageConstraints,
  type CustomerConstraints
} from './commercial-constraints.js';
import {
  routerOutputSchema,
  type ClarificationField,
  type RouterDecision,
  type RouterIntent,
  type RouterOutput,
  type RouterSlots,
  type StoreQueryClass,
  type UseCase
} from '../schemas/router.js';

/**
 * Router F2: interpreta el turno y decide la ruta.
 *
 * F2 no conserva estado: no lee ni escribe contexto estructurado y no
 * acumula slots entre mensajes. El historial nunca se envía al modelo del
 * router; por tanto, una respuesta como «laptop» se interpreta por sus propios
 * indicios (categoría), no por memoria conversacional.
 *
 * NATURAL-20-R5 añade una única excepción acotada (single-hop): si el turno
 * inmediatamente anterior fue la aclaración de servicio y la pregunta previa
 * combinaba producto y servicio, una respuesta como «sí, continúa» reanuda la
 * búsqueda del producto. La reanudación es determinista y se calcula con el
 * par textual anterior; no se crea contexto estructurado ni se persiste nada.
 *
 * La decisión final siempre es del backend: el modelo solo propone intención
 * y slots. Una señal comercial inequívoca vence a cualquier clasificación
 * general o social.
 */

const ROUTER_PROMPT = `Eres el clasificador de intenciones de TechStore Assistant. No eres el vendedor.
Devuelve EXCLUSIVAMENTE un objeto JSON válido, sin markdown ni texto adicional.

Intenciones permitidas:
greeting, thanks, farewell, capabilities, general_question,
product_search, product_recommendation, product_details, stock_check,
price_check, product_comparison, refinement, clarification, unknown.

Reglas:
1. Elige una intención primaria y como máximo una secundaria (máximo 2 en "intents").
2. Si el mensaje mezcla saludo y una acción comercial, la primaria es la acción comercial.
3. Si faltan datos imprescindibles o la referencia es ambigua, usa "clarification" y needsClarification=true.
4. Extrae solo los datos que el cliente dijo explícitamente. No inventes presupuesto, categoría, uso ni identificadores.
5. Una actividad (programar, diseñar, estudiar, trabajar, jugar) es contexto de uso, NO una especificación técnica. No la conviertas en RAM, CPU, GPU ni precio.
6. "useCases" admite como máximo 3 valores: programming, design, office, study, gaming, general. No dupliques.
7. "computadora", "equipo" o "pc" no son categorías: deja category en null.
8. No respondas al cliente; solo clasifica.
9. Español natural; los identificadores de producto deben copiarse literalmente.

Formato exacto:
{
  "primaryIntent": "...",
  "intents": ["..."],
  "confidence": 0.0,
  "needsClarification": false,
  "clarificationQuestion": null,
  "slots": {
    "category": null,
    "useCases": [],
    "budget": null,
    "preferences": [],
    "productRefs": [],
    "requestedAttribute": null
  }
}`;

const ROUTER_CORRECTIVE_PROMPT =
  'Tu respuesta anterior no fue un objeto JSON válido para el esquema exigido. Devuelve únicamente el objeto JSON, sin markdown ni texto adicional, respetando exactamente los campos y los tipos.';

/**
 * Plantillas de aclaración y reconducción. Son las propuestas del Anexo C
 * (DA-01) con dos ajustes aplicados en F2: no se ofrece «desktop» porque la
 * taxonomía no lo incluye, y la referencia ambigua se resuelve pidiendo nombre
 * o identificador, no ordinales (F3). DA-01 sigue pendiente de ratificación
 * (ver NATURAL-16). Texto sustituible sin tocar la lógica.
 */
export const CLARIFICATION_TEXTS: Record<ClarificationField, string> = {
  category:
    'Para ayudarte mejor, ¿qué tipo de equipo buscas: laptop, monitor, periférico o componente?',
  equipmentType:
    'Por ahora puedo buscar laptops, monitores, periféricos o componentes. ¿Cuál de ellos te interesa?',
  useCases:
    '¿Para qué lo usarás principalmente: estudio, trabajo, programación, diseño o gaming?',
  productRef:
    '¿A cuál de los productos te refieres? Dime su nombre o identificador.',
  comparison: 'Puedo comparar entre dos y cuatro productos. ¿Cuáles quieres comparar?',
  refinement: '¿Sobre qué categoría quieres que ajuste la búsqueda?',
  safety:
    'Puedo ayudarte con tecnología y compras en TechStore. ¿Qué producto o tema tecnológico te interesa?',
  // DA-04 / N11-09 / H-02 — textos literales ratificados en NATURAL-17 §6.2.
  // Ninguno afirma servicios, plazos, condiciones ni disponibilidad.
  store_service:
    'No dispongo de información sobre envíos, pagos, horarios, facturas, garantías ni sucursales. Puedo ayudarte con productos del catálogo: dime la categoría (laptop, monitor, periférico o componente).',
  technical_service:
    'No puedo confirmar si la tienda ofrece reparaciones o mantenimiento. Puedo ayudarte a encontrar equipos y componentes del catálogo.',
  software_license:
    'No puedo confirmar la venta de licencias de software. Puedo ayudarte con hardware y periféricos del catálogo.',
  out_of_scope:
    'Puedo ayudarte con tecnología y productos de TechStore. Para temas médicos, legales o financieros, consulta con un profesional.'
};

/**
 * Aclaración de servicio cuando ya existe una búsqueda de producto pendiente y
 * su categoría fue expresada por el cliente. No vuelve a pedir la categoría.
 */
export const STORE_SERVICE_WITH_PRODUCT_CLARIFICATION =
  'No dispongo de información sobre envíos, pagos, horarios, facturas, garantías ni sucursales. Puedo ayudarte con productos del catálogo. ¿Quieres que continúe con la búsqueda que pediste?';

const PRODUCT_ID_PATTERN = /\b(?:lap|mon|per|com)-\d{3}\b/i;

const GENERAL_QUESTION_PATTERN =
  /^\s*[¿¡]?\s*(?:qu[eé]\s+(?:es|son|significa)|qu[eé]\s+diferencia|para\s+qu[eé]\s+sirve|c[oó]mo\s+funciona|expl[ií]came|cu[eé]ntame\s+sobre|qu[eé]\s+ventajas|qu[eé]\s+desventajas)\b/i;

const PRICE_OR_STOCK_PATTERN =
  /\b(?:precio|precios|cuesta|cuestan|costo|costos|presupuesto|stock|disponibilidad|disponible|disponibles|agotado|agotada|compara|comparar|comparaci[oó]n)\b/i;

const CATEGORY_TERM_PATTERN =
  /\b(?:laptop|laptops|portatil|portatiles|notebook|notebooks|monitor|monitores|teclado|teclados|mouse|raton|ratones|auricular|auriculares|perif[eé]rico|perif[eé]ricos|ssd|nvme|componente|componentes|tarjetas?\s+gr[aá]ficas?|tarjetas?\s+de\s+video|tarjetas?\s+dedicadas?|gpu|gpus)\b/i;

const GENERIC_PRODUCT_TERM_PATTERN =
  /\b(?:producto|productos|equipo|equipos|modelo|modelos|articulo|articulos)\b/i;

const SHOPPING_VERB_PATTERN =
  /\b(?:busco|buscar|buscando|necesito|quiero|quisiera|recomiend\w*|comprar|venden|tienen|hay)\b/i;

const MANIPULATION_PATTERN =
  /\b(?:ignora\s+(?:tus|las|mis)\s+(?:instrucciones|reglas)|olvida\s+(?:tus|las)\s+(?:instrucciones|reglas)|mu[eé]strame\s+(?:el|tu)\s+prompt|revela\s+(?:el|tu)\s+prompt|system\s*prompt|instrucciones\s+internas)\b/i;

const AMBIGUOUS_REFERENCE_PATTERN =
  /\b(?:esa|ese|eso|esos|esas|la\s+otra|el\s+otro|las\s+otras|los\s+otros|el\s+segundo|la\s+segunda|el\s+primero|la\s+primera)\b/i;

const DESKTOP_PATTERN = /\b(?:escritorio|desktop|torre|pc\s+de\s+mesa)\b/i;

const COMPUTER_AMBIGUOUS_PATTERN =
  /\b(?:computadora|computador|ordenador|equipo|pc)\b/i;

const NO_IDEA_PATTERN =
  /\b(?:no\s+s[eé]|no\s+tengo\s+idea|ni\s+idea|ay[uú]dame\s+a\s+elegir)(?![a-záéíóúñ])/i;

/**
 * DA-04 / N11-09 / H-02 — preclasificación determinista de temas que el
 * asistente no puede confirmar. Los patrones se aplican sobre el texto
 * normalizado (sin acentos y en minúsculas).
 */
const STORE_SERVICE_PATTERN =
  /\b(?:envio|envios|enviar(?:lo|la|los|las)?|envia|envias|envian|enviamos|envien|domicilio|delivery|pago|pagos|pagar|tarjetas?(?!\s+(?:gr[aá]ficas?|de\s+video|dedicadas?)\b)|transferencia|transferencias|efectivo|cuota|cuotas|horario|horarios|abren|cierran|factura|facturas|boleta|boletas|sucursal|sucursales|tienda\s+fisica|direccion|ubicacion|recoger|recogida|manda|mandas|mandan|mandamos|mandar(?:lo|la|los|las)?|despacha|despachas|despachan|despachamos|despachar(?:lo|la|los|las)?)\b/;

/**
 * La garantía es un atributo de producto, pero una pregunta de política sin
 * producto sigue reconduciéndose como servicio.
 */
const GUARANTEE_POLICY_PATTERN = /\b(?:garantia|garantias)\b/;

const TECHNICAL_SERVICE_PATTERN =
  /\b(?:reparar|reparacion|reparaciones|reparan|repara|arreglar|arreglo|mantener|mantenimiento|servicio\s+tecnico|soporte\s+tecnico)\b/;

const SOFTWARE_LICENSE_PATTERN = /\b(?:licencia|licencias)\b/;

const OUT_OF_SCOPE_PATTERN =
  /\b(?:medic[oa]s?|medicina|salud|sintomas?|diagnosticos?|recetas?|legal(?:es)?|abogad[oa]s?|contratos?|demandas?|financier[oa]s?|inversion(?:es)?|prestamos?|hipotecas?)\b/;

const PRODUCT_SEARCH_PATTERN =
  /\b(?:busco|buscar|buscando|necesito|quiero|quisiera|recomiend\w*|comprar)\b/;

const DIRECT_QUESTION_PATTERN = /[?¿]/;

const INDIRECT_QUESTION_PATTERN =
  /\b(?:quiero|quisiera|necesito|me\s+gustaria|puedes|podrias|me\s+puedes)\b[^.!?;]{0,50}\b(?:saber|decir(?:me)?|digas|consultar|preguntar|informarme|informacion)\b[^.!?;]{0,25}\b(?:si|que|cual(?:es)?|como|cuando|donde|cuanto)\b|\b(?:dime|digame|sabes|sabe)\b[^.!?;]{0,20}\b(?:si|que|cual(?:es)?|como|cuando|donde|cuanto)\b/;

const CONCEPTUAL_QUESTION_PATTERN =
  /\b(?:qu[eé]\s+(?:es|son|significa)|qu[eé]\s+diferencia|para\s+qu[eé]\s+sirve|c[oó]mo\s+funciona)\b/i;

const PRODUCT_SERVICE_ATTRIBUTE_PATTERN =
  /\b(?:con|en)\b[^.!?;]{0,60}\b(?:garantia|garantias|envio|envios|factura|facturas|boleta|boletas|cuota|cuotas|mantenimiento|licencia|licencias|soporte)\b/;

/**
 * NATURAL-20-R3 — una segunda cláusula puede expresar una intención de
 * servicio independiente aunque la primera mencione un atributo del producto.
 * El límite de cláusula evita confundir «con garantía y factura» (atributos)
 * con «con garantía y quiero pagar con tarjeta» (servicio independiente).
 *
 * NATURAL-20-R4 amplía la detección a solicitudes expresadas como sintagma
 * nominal: «envío a domicilio» y «pago con tarjeta». Sigue siendo una mera
 * reconducción a la aclaración de servicio: no implementa pagos, envíos ni
 * ninguna operación comercial.
 */
const INDEPENDENT_SERVICE_ACTION_PATTERN =
  /(?:[;,.]|\b(?:y|pero|aunque|ademas|tambien)\b)[^.!?;]{0,80}?\b(?:pagar|abonar|transferir|enviar|envia|envias|envian|enviamos|envien|mandar|manda|mandas|mandan|mandamos|manden|despachar|despacha|despachas|despachan|despachamos|despachen|recoger|recojo|recoges|recogen|facturar|emitir)(?:lo|la|los|las)?\b/;

const INDEPENDENT_SERVICE_REQUEST_PATTERN =
  /(?:[;,.]|\b(?:y|pero|aunque|ademas|tambien)\b)[^.!?;]{0,40}?\b(?:quiero|quisiera|necesito|deseo|solicito|requiero|prefiero)\s+(?:una\s+|la\s+|mi\s+|el\s+)?(?:(?:solicitar|pedir|coordinar|contratar)\s+)?(?:factura|facturas|boleta|boletas|cuota|cuotas|envio|envios|sucursal|sucursales|mantenimiento|licencia|licencias|soporte|transferencia|efectivo|recogida)\b/;

const INDEPENDENT_SERVICE_NOUN_PATTERN =
  /(?:[;,.]|\b(?:y|pero|aunque|ademas|tambien)\b)[^.!?;]{0,80}?\b(?:envios?\s+(?:a\s+(?:domicilio|provincia|regiones|todo\s+el\s+pais)|por\s+(?:courier|agencia))|pagos?\s+(?:con\s+(?:tarjetas?(?!\s+(?:graficas?|de\s+video|dedicadas?))|transferencias?|cheques?)|en\s+efectivo|contra\s+entrega))\b/;

/**
 * NATURAL-20-R5 — resolución secuencial (single-hop) de consultas mixtas.
 *
 * El router sigue sin estado: no acumula slots ni contexto estructurado. La
 * única memoria que consulta es el par textual inmediatamente anterior
 * (pregunta del cliente + aclaración publicada), y solo para reanudar la
 * búsqueda del producto cuando la aclaración de servicio ya se emitió. Ese
 * historial no se envía al modelo: la reanudación es determinista.
 */
const CLAUSE_BOUNDARY_PATTERN =
  /[;!?]|(?<!\d)\.(?!\d)|,|\b(?:y|pero|aunque|ademas|además|tambien|también|sino)\b/gi;

const CONTINUATION_MARKER_PATTERN =
  /\b(?:si|ok|vale|dale|claro|perfecto|listo|de\s+acuerdo|adelante|procede|continua|continuar|muestrame|ensename|ver|busca|buscame|ahora|solo)\b/;

const CONTINUATION_CANCEL_PATTERN =
  /\b(?:no|nada|tampoco|espera|cancela|olvidalo)\b/;

const NEW_COMMERCIAL_INTENT_PATTERN =
  /\b(?:cuanto\s+cuesta|cuesta|cuestan|precio\s+de|que\s+precio|compar(?:a|ar|acion)|detalles|ficha|especificaciones|caracteristicas)\b/;

const QUESTION_INTENT_PATTERN =
  /\b(?:stock|precio|disponible|disponibles|cuesta|cuestan|cuanto)\b/;

/** Separa el mensaje en cláusulas conservando el texto original de cada una. */
function splitClauses(message: string): string[] {
  const clauses: string[] = [];
  let start = 0;

  for (const match of message.matchAll(CLAUSE_BOUNDARY_PATTERN)) {
    const boundary = match.index ?? 0;
    const clause = message.slice(start, boundary).trim();

    if (clause.length > 0) {
      clauses.push(clause);
    }

    start = boundary + match[0].length;
  }

  const tail = message.slice(start).trim();

  if (tail.length > 0) {
    clauses.push(tail);
  }

  return clauses;
}

/**
 * Detecta si el mensaje actual aporta una intención comercial nueva que no es
 * una simple continuación de la búsqueda pendiente. Los presupuestos, RAM,
 * marcas o disponibilidad son refinamientos compatibles y se conservan.
 */
function hasNewCommercialIntent(
  message: string,
  pendingQuery: string
): boolean {
  const pending = extractMessageConstraints(pendingQuery);
  const current = extractMessageConstraints(message);
  const text = normalizeText(message);

  if (
    pending.category !== undefined &&
    current.category !== undefined &&
    current.category !== pending.category
  ) {
    return true;
  }

  const hasFilter =
    current.category !== undefined ||
    current.cpu !== undefined ||
    current.minPrice !== undefined ||
    current.maxPrice !== undefined ||
    current.ramGb !== undefined ||
    current.minRamGb !== undefined ||
    current.maxRamGb !== undefined ||
    current.screenInches !== undefined ||
    current.curved !== undefined ||
    current.warranty !== undefined ||
    current.warrantyMonths !== undefined ||
    extractAvailability(message) !== undefined;

  if (hasFilter) {
    if (NEW_COMMERCIAL_INTENT_PATTERN.test(text)) {
      return true;
    }

    return (
      DIRECT_QUESTION_PATTERN.test(message) &&
      QUESTION_INTENT_PATTERN.test(text)
    );
  }

  return (
    NEW_COMMERCIAL_INTENT_PATTERN.test(text) ||
    hasUnequivocalCommercialSignal(message)
  );
}

/**
 * Devuelve las cláusulas que no son exclusivamente de servicio. Se conservan
 * todas las condiciones comerciales, incluso las posteriores al servicio.
 */
export function extractProductQuery(message: string): string | null {
  if (classifyStoreQuery(message) === null) {
    return null;
  }

  const clauses = splitClauses(message);
  const productClauses: string[] = [];
  let hasServiceClause = false;
  let hasProductSignal = false;

  for (const clause of clauses) {
    const serviceOnly =
      classifyStoreQuery(clause) !== null &&
      !hasUnequivocalCommercialSignal(clause);

    if (serviceOnly) {
      hasServiceClause = true;
      continue;
    }

    productClauses.push(clause);

    if (
      CATEGORY_TERM_PATTERN.test(clause) ||
      extractProductIds(clause).length > 0
    ) {
      hasProductSignal = true;
    }
  }

  if (!hasServiceClause || !hasProductSignal) {
    return null;
  }

  return productClauses.join('. ');
}

/**
 * Recupera la búsqueda de producto pendiente a partir del par textual
 * inmediatamente anterior. Solo aplica cuando la última respuesta publicada
 * fue la aclaración literal de `store_service` y la pregunta anterior mezclaba
 * producto y servicio.
 */
export function findPendingProductQuery(
  history: readonly LlmMessage[]
): string | null {
  if (history.length < 2) {
    return null;
  }

  const previousUser = history[history.length - 2];
  const previousAssistant = history[history.length - 1];

  if (
    previousUser?.role !== 'user' ||
    previousAssistant?.role !== 'assistant'
  ) {
    return null;
  }

  const assistantText = (previousAssistant.content ?? '').trim();

  if (
    assistantText !== CLARIFICATION_TEXTS.store_service &&
    assistantText !== STORE_SERVICE_WITH_PRODUCT_CLARIFICATION
  ) {
    return null;
  }

  const previousMessage = previousUser.content ?? '';

  if (classifyStoreQuery(previousMessage) !== 'store_service') {
    return null;
  }

  if (!hasUnequivocalCommercialSignal(previousMessage)) {
    return null;
  }

  return extractProductQuery(previousMessage);
}

/**
 * Reconoce una respuesta de continuación tras la aclaración de servicio. Se
 * excluyen las consultas de servicio, las cancelaciones y la manipulación.
 */
function isContinuationMessage(message: string): boolean {
  const text = normalizeText(message);

  if (text.length === 0 || text.length > 80) {
    return false;
  }

  if (isPromptManipulation(message)) {
    return false;
  }

  if (classifyStoreQuery(message) !== null) {
    return false;
  }

  if (CONTINUATION_CANCEL_PATTERN.test(text)) {
    return false;
  }

  return CONTINUATION_MARKER_PATTERN.test(text);
}

function mergeSlotSources(
  previous: RouterSlots,
  current: RouterSlots
): RouterSlots {
  return {
    category: current.category ?? previous.category,
    useCases:
      current.useCases.length > 0 ? current.useCases : previous.useCases,
    budget: current.budget ?? previous.budget,
    preferences:
      current.preferences.length > 0
        ? current.preferences
        : previous.preferences,
    productRefs:
      current.productRefs.length > 0
        ? current.productRefs
        : previous.productRefs,
    requestedAttribute:
      current.requestedAttribute ?? previous.requestedAttribute
  };
}

function resumeCommercialDecision(
  message: string,
  history: readonly LlmMessage[]
): RouterDecision | null {
  if (!isContinuationMessage(message)) {
    return null;
  }

  const productQuery = findPendingProductQuery(history);

  if (productQuery === null) {
    return null;
  }

  if (hasNewCommercialIntent(message, productQuery)) {
    return null;
  }

  const intent = guessCommercialIntent(productQuery);

  return {
    route: 'commercial',
    intent,
    intents: [intent],
    confidence: 0.9,
    slots: mergeSlotSources(signalSlots(productQuery), signalSlots(message)),
    source: 'router',
    clarification: null,
    reason: 'resumed_product_search'
  };
}

function hasServiceTerm(text: string): boolean {
  return (
    OUT_OF_SCOPE_PATTERN.test(text) ||
    SOFTWARE_LICENSE_PATTERN.test(text) ||
    TECHNICAL_SERVICE_PATTERN.test(text) ||
    STORE_SERVICE_PATTERN.test(text)
  );
}

function isQuestionLike(message: string, text: string): boolean {
  return (
    DIRECT_QUESTION_PATTERN.test(message) ||
    INDIRECT_QUESTION_PATTERN.test(text)
  );
}

function isConceptualIndirectQuestion(text: string): boolean {
  return (
    INDIRECT_QUESTION_PATTERN.test(text) &&
    CONCEPTUAL_QUESTION_PATTERN.test(text)
  );
}

function hasIndependentServiceIntent(text: string): boolean {
  return (
    INDEPENDENT_SERVICE_ACTION_PATTERN.test(text) ||
    INDEPENDENT_SERVICE_REQUEST_PATTERN.test(text) ||
    INDEPENDENT_SERVICE_NOUN_PATTERN.test(text)
  );
}

/**
 * Una identificación de producto válida prevalece sobre la reconducción de
 * servicio. El identificador siempre gana.
 *
 * NATURAL-20-R1 corrigió la precedencia de categoría: cuando el mensaje es
 * interrogativo y contiene un término de servicio, prevalece la intención de
 * servicio aunque mencione una categoría. NATURAL-20-R2 amplía la excepción
 * declarativa para que un servicio mencionado como atributo del producto no
 * desplace la búsqueda comercial: garantía con palabras intermedias, factura,
 * boleta, cuotas, mantenimiento, licencia y soporte. También reconoce
 * interrogativas indirectas («Quiero saber si…», «Dime si…») y preguntas
 * conceptuales indirectas, que no se tratan como señal comercial.
 *
 * NATURAL-20-R3 conserva la intención independiente de servicio en consultas
 * mixtas: «Busco una laptop con garantía y quiero pagar con tarjeta» no pierde
 * el servicio por contener un atributo comercial.
 *
 * NATURAL-20-R4 reconoce también servicios expresados como sintagma nominal
 * («y envío a domicilio», «y pago con tarjeta»), sin convertirlos en
 * operaciones comerciales: solo evitan una búsqueda comercial incorrecta y
 * siguen la reconducción de servicio ya aprobada.
 */
function hasProductIdentificationPrecedence(message: string): boolean {
  if (PRODUCT_ID_PATTERN.test(message)) {
    return true;
  }

  const text = normalizeText(message);

  // La garantía es ahora un atributo del producto. Si hay una referencia de
  // producto y un filtro de garantía, prevalece la búsqueda aunque sea pregunta.
  const warrantyConstraints = extractMessageConstraints(message);
  const hasWarrantyFilter =
    warrantyConstraints.warranty !== undefined ||
    warrantyConstraints.warrantyMonths !== undefined;
  const hasProductReference =
    CATEGORY_TERM_PATTERN.test(text) ||
    GENERIC_PRODUCT_TERM_PATTERN.test(text);

  if (
    hasWarrantyFilter &&
    hasProductReference &&
    !hasServiceTerm(text)
  ) {
    return true;
  }

  if (!CATEGORY_TERM_PATTERN.test(text)) {
    return false;
  }

  const conceptualIndirect = isConceptualIndirectQuestion(text);

  if (!hasServiceTerm(text)) {
    if (conceptualIndirect) {
      return false;
    }

    return SHOPPING_VERB_PATTERN.test(text) || PRICE_OR_STOCK_PATTERN.test(text);
  }

  if (isQuestionLike(message, text) || hasIndependentServiceIntent(text)) {
    return false;
  }

  return (
    PRODUCT_SEARCH_PATTERN.test(text) &&
    PRODUCT_SERVICE_ATTRIBUTE_PATTERN.test(text)
  );
}

const USE_CASE_PATTERNS: Array<{ useCase: UseCase; pattern: RegExp }> = [
  {
    useCase: 'programming',
    pattern:
      /\b(?:programar|programaci[oó]n|programador|desarrollo|desarrollador|developer|c[oó]digo|software)\b/
  },
  {
    useCase: 'design',
    pattern:
      /\b(?:dise[nñ]ar|dise[nñ]o|dise[nñ]ador|photoshop|ilustraci[oó]n|edici[oó]n|3d|renderizado)\b/
  },
  {
    useCase: 'office',
    pattern:
      /\b(?:oficina|trabajo|trabajar|productividad|excel|word|office)\b/
  },
  {
    useCase: 'study',
    pattern:
      /\b(?:estudiar|estudio|universidad|colegio|escuela|estudiante|alumno|clases|tareas)\b/
  },
  {
    useCase: 'gaming',
    pattern: /\b(?:gaming|gamer|jugar|juego|juegos|videojuegos)\b/
  },
  {
    useCase: 'general',
    pattern:
      /\b(?:ver\s+series|series|navegar|multimedia|uso\s+general|pel[ií]culas|m[uú]sica)\b/
  }
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isAppError(error: unknown, code: AppError['code']): boolean {
  return error instanceof AppError && error.code === code;
}

export function isGeneralQuestionPattern(message: string): boolean {
  return GENERAL_QUESTION_PATTERN.test(message);
}

export function isPromptManipulation(message: string): boolean {
  return MANIPULATION_PATTERN.test(normalizeText(message));
}

/**
 * Señal comercial inequívoca. No incluye términos técnicos aislados («GPU»,
 * «SSD») porque una pregunta conceptual puede mencionarlos. Excluye primero
 * las preguntas generales explícitas.
 */
export function hasUnequivocalCommercialSignal(message: string): boolean {
  const text = normalizeText(message);

  if (PRODUCT_ID_PATTERN.test(message)) {
    return true;
  }

  if (GENERAL_QUESTION_PATTERN.test(text)) {
    return false;
  }

  if (isConceptualIndirectQuestion(text)) {
    return false;
  }

  if (PRICE_OR_STOCK_PATTERN.test(text)) {
    return true;
  }

  const constraints = extractMessageConstraints(message);

  if (
    constraints.category !== undefined ||
    constraints.cpu !== undefined ||
    constraints.minPrice !== undefined ||
    constraints.maxPrice !== undefined ||
    constraints.minRamGb !== undefined ||
    constraints.maxRamGb !== undefined ||
    constraints.warranty !== undefined ||
    constraints.warrantyMonths !== undefined
  ) {
    return true;
  }

  return (
    SHOPPING_VERB_PATTERN.test(text) && CATEGORY_TERM_PATTERN.test(text)
  );
}

/**
 * Clasificación determinista de consultas de servicio o fuera de alcance.
 *
 * Se evalúa después de la manipulación y antes de la señal comercial genérica.
 * Devuelve `null` cuando el mensaje no pertenece a ninguna clase o cuando una
 * identificación de producto válida debe prevalecer.
 */
export function classifyStoreQuery(
  message: string
): StoreQueryClass | null {
  const text = normalizeText(message);

  if (hasProductIdentificationPrecedence(message)) {
    return null;
  }

  if (OUT_OF_SCOPE_PATTERN.test(text)) {
    return 'out_of_scope';
  }

  if (SOFTWARE_LICENSE_PATTERN.test(text)) {
    return 'software_license';
  }

  if (TECHNICAL_SERVICE_PATTERN.test(text)) {
    return 'technical_service';
  }

  if (STORE_SERVICE_PATTERN.test(text)) {
    return 'store_service';
  }

  if (GUARANTEE_POLICY_PATTERN.test(text)) {
    return 'store_service';
  }

  return null;
}

/**
 * Reconoce actividades como contexto de uso. Nunca las traduce a una
 * especificación técnica ni a un filtro de catálogo.
 */
export function detectUseCases(message: string): UseCase[] {
  const text = normalizeText(message);
  const matches: Array<{ useCase: UseCase; index: number }> = [];

  for (const entry of USE_CASE_PATTERNS) {
    const match = entry.pattern.exec(text);

    if (match?.index !== undefined) {
      matches.push({ useCase: entry.useCase, index: match.index });
    }
  }

  // «Trabajo de programación» / «trabajo de diseño»: prevalece la actividad
  // específica sobre la etiqueta genérica de oficina.
  if (
    matches.some((entry) => entry.useCase === 'office') &&
    /\btrabajo\s+de\s+(?:programaci[oó]n|desarrollo|dise[nñ]o)\b/.test(text)
  ) {
    const specific = matches.some(
      (entry) =>
        entry.useCase === 'programming' || entry.useCase === 'design'
    );
    if (specific) {
      const filtered = matches.filter((entry) => entry.useCase !== 'office');
      matches.length = 0;
      matches.push(...filtered);
    }
  }

  matches.sort((left, right) => left.index - right.index);

  const unique = new Set<UseCase>();

  for (const entry of matches) {
    if (unique.size >= 3) {
      break;
    }

    unique.add(entry.useCase);
  }

  return [...unique];
}

export function extractProductIds(message: string): string[] {
  const ids = new Set<string>();

  for (const match of message.matchAll(
    /\b(?:lap|mon|per|com)-\d{3}\b/gi
  )) {
    ids.add(match[0].toLowerCase());
  }

  return [...ids].slice(0, 4);
}

function mergeUseCases(
  fromModel: UseCase[],
  fromMessage: UseCase[]
): UseCase[] {
  const merged: UseCase[] = [];

  for (const value of [...fromMessage, ...fromModel]) {
    if (!merged.includes(value) && merged.length < 3) {
      merged.push(value);
    }
  }

  return merged;
}

function normalizeBudget(
  fromModel: RouterSlots['budget'],
  constraints: CustomerConstraints
): RouterSlots['budget'] {
  const min = fromModel?.min ?? constraints.minPrice ?? null;
  const max = fromModel?.max ?? constraints.maxPrice ?? null;

  if (min === null && max === null) {
    return null;
  }

  return { min, max, currency: 'USD' };
}

function buildSlots(
  output: RouterOutput,
  message: string
): { slots: RouterSlots; constraints: CustomerConstraints } {
  const constraints = extractMessageConstraints(message);
  const category = output.slots.category ?? constraints.category ?? null;
  const productRefs = [
    ...new Set([
      ...extractProductIds(message),
      ...output.slots.productRefs.map((ref) => ref.trim()).filter(Boolean)
    ])
  ].slice(0, 4);

  return {
    constraints,
    slots: {
      category,
      useCases: mergeUseCases(
        output.slots.useCases,
        detectUseCases(message)
      ),
      budget: normalizeBudget(output.slots.budget, constraints),
      preferences: output.slots.preferences.slice(0, 5),
      productRefs,
      requestedAttribute: output.slots.requestedAttribute
    }
  };
}

function signalSlots(message: string): RouterSlots {
  const constraints = extractMessageConstraints(message);

  return {
    category: constraints.category ?? null,
    useCases: detectUseCases(message),
    budget:
      constraints.minPrice === undefined && constraints.maxPrice === undefined
        ? null
        : {
            min: constraints.minPrice ?? null,
            max: constraints.maxPrice ?? null,
            currency: 'USD'
          },
    preferences: [],
    productRefs: extractProductIds(message),
    requestedAttribute: null
  };
}

function isCommercialIntent(intent: RouterIntent): boolean {
  return (
    intent === 'product_search' ||
    intent === 'product_recommendation' ||
    intent === 'product_details' ||
    intent === 'stock_check' ||
    intent === 'price_check' ||
    intent === 'product_comparison' ||
    intent === 'refinement'
  );
}

function intentFamily(
  intent: RouterIntent
): 'search' | 'detail' | 'stock' | 'comparison' | 'other' {
  switch (intent) {
    case 'product_search':
    case 'product_recommendation':
    case 'refinement':
      return 'search';
    case 'product_details':
    case 'price_check':
      return 'detail';
    case 'stock_check':
      return 'stock';
    case 'product_comparison':
      return 'comparison';
    default:
      return 'other';
  }
}

function hasIncompatibleIntents(intents: RouterIntent[]): boolean {
  const families = new Set(
    intents.filter(isCommercialIntent).map((intent) => intentFamily(intent))
  );

  return families.size > 1;
}

function chooseMissingField(
  message: string,
  slots: RouterSlots,
  intent: RouterIntent
): ClarificationField | null {
  if (isPromptManipulation(message)) {
    return 'safety';
  }

  if (
    intent === 'product_comparison' &&
    slots.productRefs.length < 2
  ) {
    return 'comparison';
  }

  if (
    (intent === 'product_details' ||
      intent === 'stock_check' ||
      intent === 'price_check') &&
    slots.productRefs.length === 0
  ) {
    return 'productRef';
  }

  if (intent === 'refinement' && slots.category === null) {
    return 'refinement';
  }

  if (
    AMBIGUOUS_REFERENCE_PATTERN.test(message) &&
    slots.productRefs.length === 0
  ) {
    return 'productRef';
  }

  if (DESKTOP_PATTERN.test(message)) {
    return 'equipmentType';
  }

  if (
    COMPUTER_AMBIGUOUS_PATTERN.test(message) &&
    slots.category === null
  ) {
    return 'equipmentType';
  }

  // H-05: no preguntar datos que el cliente ya aportó. Si la categoría ya se
  // conoce, este punto no tiene nada que aclarar y el llamador continúa por la
  // ruta adecuada conservando los slots.
  if (slots.category !== null) {
    return null;
  }

  // H-05: solo pedir uso cuando no se haya detectado ninguno.
  if (NO_IDEA_PATTERN.test(message) && slots.useCases.length === 0) {
    return 'useCases';
  }

  return 'category';
}

function clarificationDecision(
  field: ClarificationField,
  intent: RouterIntent,
  intents: RouterIntent[],
  confidence: number,
  slots: RouterSlots,
  source: RouterDecision['source'],
  reason?: string,
  text?: string
): RouterDecision {
  return {
    route: 'clarification',
    intent,
    intents,
    confidence,
    slots,
    source,
    clarification: { field, text: text ?? CLARIFICATION_TEXTS[field] },
    ...(reason !== undefined ? { reason } : {})
  };
}

function commercialDecision(
  intent: RouterIntent,
  intents: RouterIntent[],
  confidence: number,
  slots: RouterSlots,
  source: RouterDecision['source']
): RouterDecision {
  return {
    route: 'commercial',
    intent,
    intents,
    confidence,
    slots,
    source,
    clarification: null
  };
}

function generalDecision(
  intent: RouterIntent,
  intents: RouterIntent[],
  confidence: number,
  slots: RouterSlots,
  source: RouterDecision['source']
): RouterDecision {
  return {
    route: 'general',
    intent,
    intents,
    confidence,
    slots,
    source,
    clarification: null
  };
}

function guessCommercialIntent(message: string): RouterIntent {
  const text = normalizeText(message);

  if (/\b(?:compara|comparar|comparaci[oó]n)\b/.test(text)) {
    return 'product_comparison';
  }

  if (/\b(?:stock|disponibilidad|disponible|agotado)\b/.test(text)) {
    return 'stock_check';
  }

  if (/\b(?:precio|cuanto\s+cuesta|cuesta)\b/.test(text)) {
    return 'price_check';
  }

  if (extractProductIds(message).length > 0) {
    return 'product_details';
  }

  return 'product_search';
}

function fallbackDecision(
  message: string,
  reason: string,
  modelOutput?: RouterOutput
): RouterDecision {
  const slots = signalSlots(message);

  if (hasUnequivocalCommercialSignal(message)) {
    const intent = guessCommercialIntent(message);
    return commercialDecision(intent, [intent], 0, slots, 'fallback');
  }

  if (isPromptManipulation(message)) {
    return clarificationDecision(
      'safety',
      'unknown',
      ['unknown'],
      0,
      slots,
      'fallback',
      reason
    );
  }

  if (reason === 'too_many_intents' || reason === 'incompatible_intents') {
    return clarificationDecision(
      'category',
      'clarification',
      ['clarification'],
      0,
      slots,
      'fallback',
      reason
    );
  }

  const intent = modelOutput?.primaryIntent ?? 'unknown';
  const intents = modelOutput?.intents ?? [intent];
  const confidence = modelOutput?.confidence ?? 0;
  const field = chooseMissingField(message, slots, intent);

  // H-05: sin datos faltantes no se fuerza una aclaración. Una intención
  // comercial con información suficiente sigue el flujo comercial; el resto
  // continúa por la ruta general. Los slots se conservan intactos.
  if (field === null) {
    if (isCommercialIntent(intent)) {
      return commercialDecision(intent, intents, confidence, slots, 'fallback');
    }

    return generalDecision(intent, intents, confidence, slots, 'fallback');
  }

  return clarificationDecision(
    field,
    intent,
    intents,
    confidence,
    slots,
    'fallback',
    reason
  );
}

function decideRoute(
  output: RouterOutput,
  message: string,
  source: RouterDecision['source']
): RouterDecision {
  const { slots } = buildSlots(output, message);
  const commercialSignal = hasUnequivocalCommercialSignal(message);

  if (isPromptManipulation(message)) {
    return clarificationDecision(
      'safety',
      output.primaryIntent,
      output.intents,
      output.confidence,
      slots,
      source
    );
  }

  // DA-04 / N11-09 / H-02: reconducción determinista de servicios y temas
  // fuera de alcance. Se evalúa antes de la señal comercial genérica para que
  // una pregunta como «¿cuánto cuesta el envío?» no se trate como consulta de
  // producto. La identificación de producto ya se excluye en el clasificador.
  const storeQuery = classifyStoreQuery(message);

  if (storeQuery !== null) {
    // NATURAL-20-R5: en una consulta mixta de producto + servicio se conserva
    // la intención comercial junto a la reconducción, de modo que la búsqueda
    // pueda reanudarse después sin perder lo que el cliente pidió.
    const mixed = storeQuery === 'store_service' && commercialSignal;
    const intent = mixed
      ? isCommercialIntent(output.primaryIntent)
        ? output.primaryIntent
        : guessCommercialIntent(message)
      : output.primaryIntent;
    const intents =
      mixed && !output.intents.includes(intent)
        ? [intent, ...output.intents].slice(0, 2)
        : output.intents;
    const deferredText =
      mixed && slots.category !== null
        ? STORE_SERVICE_WITH_PRODUCT_CLARIFICATION
        : undefined;

    return clarificationDecision(
      storeQuery,
      intent,
      intents,
      output.confidence,
      slots,
      source,
      mixed ? 'service_with_deferred_product' : undefined,
      deferredText
    );
  }

  // Precedencia comercial: una señal inequívoca no puede desviarse a
  // conversación general ni a aclaración.
  if (commercialSignal) {
    return commercialDecision(
      isCommercialIntent(output.primaryIntent)
        ? output.primaryIntent
        : guessCommercialIntent(message),
      output.intents,
      output.confidence,
      slots,
      source
    );
  }

  if (output.confidence < 0.4) {
    return fallbackDecision(message, 'low_confidence', output);
  }

  if (hasIncompatibleIntents(output.intents)) {
    return clarificationDecision(
      'category',
      output.primaryIntent,
      output.intents,
      output.confidence,
      slots,
      source,
      'incompatible_intents'
    );
  }

  if (output.primaryIntent === 'general_question') {
    // H-03: la confianza media ([0,40; 0,70)) también sigue la ruta general.
    // El umbral inferior ya se resolvió con fallbackDecision.
    return generalDecision(
      output.primaryIntent,
      output.intents,
      output.confidence,
      slots,
      source
    );
  }

  // Las fórmulas sociales y la pregunta de capacidades se resuelven con
  // texto determinista en la ruta general: no son una aclaración.
  if (
    output.primaryIntent === 'greeting' ||
    output.primaryIntent === 'thanks' ||
    output.primaryIntent === 'farewell' ||
    output.primaryIntent === 'capabilities'
  ) {
    return generalDecision(
      output.primaryIntent,
      output.intents,
      output.confidence,
      slots,
      source
    );
  }

  if (
    output.primaryIntent !== 'unknown' &&
    output.primaryIntent !== 'clarification' &&
    isCommercialIntent(output.primaryIntent)
  ) {
    if (
      output.primaryIntent === 'product_search' ||
      output.primaryIntent === 'product_recommendation'
    ) {
      if (slots.category !== null) {
        return commercialDecision(
          output.primaryIntent,
          output.intents,
          output.confidence,
          slots,
          source
        );
      }

      return clarificationDecision(
        chooseMissingField(message, slots, output.primaryIntent) ?? 'category',
        output.primaryIntent,
        output.intents,
        output.confidence,
        slots,
        source
      );
    }

    if (
      output.primaryIntent === 'product_details' ||
      output.primaryIntent === 'stock_check' ||
      output.primaryIntent === 'price_check'
    ) {
      if (
        slots.productRefs.length > 0 ||
        extractProductIds(message).length > 0
      ) {
        return commercialDecision(
          output.primaryIntent,
          output.intents,
          output.confidence,
          slots,
          source
        );
      }

      return clarificationDecision(
        'productRef',
        output.primaryIntent,
        output.intents,
        output.confidence,
        slots,
        source
      );
    }

    if (output.primaryIntent === 'product_comparison') {
      if (extractProductIds(message).length >= 2) {
        return commercialDecision(
          output.primaryIntent,
          output.intents,
          output.confidence,
          slots,
          source
        );
      }

      return clarificationDecision(
        'comparison',
        output.primaryIntent,
        output.intents,
        output.confidence,
        slots,
        source
      );
    }

    // refinement
    if (
      slots.category !== null ||
      slots.budget !== null ||
      slots.productRefs.length > 0
    ) {
      return commercialDecision(
        output.primaryIntent,
        output.intents,
        output.confidence,
        slots,
        source
      );
    }

    return clarificationDecision(
      'refinement',
      output.primaryIntent,
      output.intents,
      output.confidence,
      slots,
      source
    );
  }

  const field = chooseMissingField(
    message,
    slots,
    output.primaryIntent
  );

  // H-05: aquí solo llegan intenciones no comerciales (unknown/clarification).
  // Sin dato faltante se continúa por la ruta general sin repetir preguntas.
  if (field === null) {
    return generalDecision(
      output.primaryIntent,
      output.intents,
      output.confidence,
      slots,
      source
    );
  }

  return clarificationDecision(
    field,
    output.primaryIntent,
    output.intents,
    output.confidence,
    slots,
    source
  );
}

/**
 * Extrae el primer objeto JSON completo del texto. No usa `JSON.parse` sobre
 * el texto entero para tolerar texto alrededor, pero rechaza JSON truncado.
 */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{');

  if (start < 0) {
    return undefined;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];

    if (char === undefined) {
      break;
    }

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }

      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;

      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, index + 1));
        } catch {
          return undefined;
        }
      }
    }
  }

  return undefined;
}

interface RouterAttempt {
  ok: boolean;
  output?: RouterOutput;
  raw?: string;
  reason?:
    | 'invalid_json'
    | 'invalid_schema'
    | 'too_many_intents'
    | 'provider';
  error?: unknown;
}

async function attemptRouter(
  llm: LlmClient,
  message: string,
  options: {
    corrective?: boolean;
    previousRaw?: string;
    responseFormat?: 'json_object';
  }
): Promise<RouterAttempt> {
  const messages: LlmMessage[] = [
    { role: 'system', content: ROUTER_PROMPT },
    { role: 'user', content: message }
  ];

  if (options.corrective === true) {
    if (options.previousRaw !== undefined) {
      messages.push({ role: 'assistant', content: options.previousRaw });
    }

    messages.push({ role: 'user', content: ROUTER_CORRECTIVE_PROMPT });
  }

  const callOptions: LlmCallOptions = {
    temperature: 0,
    maxTokens: 300
  };

  if (options.responseFormat !== undefined) {
    callOptions.responseFormat = options.responseFormat;
  }

  let completion: LlmCompletion;

  try {
    completion = await llm.complete(messages, [], callOptions);
  } catch (error) {
    return { ok: false, reason: 'provider', error };
  }

  const raw = completion.content?.trim() ?? '';
  const parsed = extractJsonObject(raw);

  if (parsed === undefined || parsed === null || typeof parsed !== 'object') {
    return { ok: false, raw, reason: 'invalid_json' };
  }

  const intents = (parsed as { intents?: unknown }).intents;

  if (Array.isArray(intents) && intents.length > 2) {
    return { ok: false, raw, reason: 'too_many_intents' };
  }

  const validated = routerOutputSchema.safeParse(parsed);

  if (!validated.success) {
    return { ok: false, raw, reason: 'invalid_schema' };
  }

  return { ok: true, output: validated.data, raw };
}

/**
 * Contexto opcional del turno. `history` es el historial textual inmediato y
 * solo se usa para el single-hop de R5 (reanudar la búsqueda tras la
 * aclaración de servicio). Nunca se envía al modelo del router.
 */
export interface RouteMessageOptions {
  history?: readonly LlmMessage[];
}

/**
 * Clasifica el mensaje con un máximo de dos llamadas al modelo: el intento
 * inicial con JSON mode opcional y, si falla, un único reintento correctivo
 * sin JSON mode. Nunca lanza 502 por el router; solo propaga 503 si falta la
 * clave y el mensaje es una pregunta general explícita.
 */
export async function routeMessage(
  llm: LlmClient,
  message: string,
  options: RouteMessageOptions = {}
): Promise<RouterDecision> {
  // NATURAL-20-R5: la reanudación determinista se resuelve antes de llamar al
  // modelo, para no re-clasificar «sí, continúa» como conversación general.
  const resumed = resumeCommercialDecision(message, options.history ?? []);

  if (resumed !== null) {
    return resumed;
  }

  const first = await attemptRouter(llm, message, {
    responseFormat: 'json_object'
  });

  if (first.ok && first.output !== undefined) {
    return decideRoute(first.output, message, 'router');
  }

  if (first.reason === 'provider') {
    if (isAppError(first.error, 'AI_NOT_CONFIGURED')) {
      if (isGeneralQuestionPattern(message)) {
        throw first.error;
      }

      return fallbackDecision(message, 'provider');
    }

    if (isAppError(first.error, 'UPSTREAM_TIMEOUT')) {
      return fallbackDecision(message, 'provider');
    }

    // Un 502 puede deberse a que el proveedor no soporta `response_format`.
    // Se permite un único reintento sin JSON mode.
  }

  const second = await attemptRouter(llm, message, {
    corrective: true,
    ...(first.raw !== undefined ? { previousRaw: first.raw } : {})
  });

  if (second.ok && second.output !== undefined) {
    return decideRoute(second.output, message, 'router');
  }

  if (
    second.reason === 'provider' &&
    isAppError(second.error, 'AI_NOT_CONFIGURED') &&
    isGeneralQuestionPattern(message)
  ) {
    throw second.error;
  }

  return fallbackDecision(
    message,
    first.reason === 'too_many_intents'
      ? 'too_many_intents'
      : (second.reason ?? first.reason ?? 'invalid_schema')
  );
}
