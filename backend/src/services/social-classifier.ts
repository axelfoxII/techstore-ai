/**
 * Pre-clasificador social determinista (F1).
 *
 * No usa el modelo ni consulta el catálogo. Solo decide si el mensaje
 * COMPLETO es un saludo, agradecimiento, despedida o pregunta de
 * capacidades. Para ello separa la cortesía inicial (saludo, gracias,
 * despedida) del contenido restante: si queda una petición real, el
 * mensaje sigue la ruta comercial existente.
 *
 * Los textos de `SOCIAL_REPLIES` son la propuesta del Anexo C del diseño
 * NATURAL-01 y siguen pendientes de ratificación literal (DA-01). Están
 * aislados aquí para poder sustituirlos sin tocar la lógica.
 */

export type SocialIntent =
  | 'greeting'
  | 'thanks'
  | 'farewell'
  | 'capabilities';

export const SOCIAL_REPLIES: Record<SocialIntent, string> = {
  greeting:
    '¡Hola! 👋 Bienvenido a TechStore. Soy tu asesor tecnológico. ¿Qué estás buscando hoy?',
  thanks: '¡Con gusto! 😊 Si necesitas algo más, aquí estoy.',
  farewell: '¡Gracias por visitarnos! Que tengas un buen día. 👋',
  capabilities:
    'Puedo ayudarte a buscar laptops y equipos, consultar precios y disponibilidad, comparar productos y orientarte según tu uso y presupuesto. ¿Qué necesitas?'
};

/**
 * Prefijo social C.12 del Anexo C. Se antepone a la respuesta comercial
 * cuando el mismo mensaje combina saludo y petición comercial.
 */
export const SOCIAL_PREFIX = '¡Hola! 👋 ';

const MAX_GREETING_LENGTH = 60;

/**
 * Saludos al inicio. Las alternativas largas van primero para que
 * «buenas tardes» no se consuma como el saludo corto «buenas».
 */
const GREETING_PATTERN =
  /^(?:buenas tardes|buenas noches|buenos dias|buen dia|que tal|hola|buenas|hey|saludos|hi|hello)\b/;

const THANKS_PATTERN =
  /\b(?:muchas gracias|mil gracias|te lo agradezco|genial gracias|gracias)\b/;

const FAREWELL_PATTERN =
  /\b(?:hasta la vista|hasta luego|hasta pronto|hasta manana|nos vemos|adios|chao|ciao|bye)\b/;

/**
 * Fórmulas sociales que acompañan a un saludo o una despedida y que no
 * constituyen una petición comercial por sí mismas.
 */
const SOCIAL_CONVERSATIONAL_PATTERN =
  /\b(?:como estas|como te va|como andas|como va|todo bien|espero que bien|espero que estes bien|mucho gusto|encantado|encantada|que gusto|un gusto|que haces)\b/;

const SOCIAL_FILLER_PATTERN =
  /\b(?:por favor|porfa|please|genial|perfecto|excelente|estupendo|buenisimo|barbaro|vale|ok|de acuerdo|muy amable|muy amables|igualmente)\b/;

/**
 * Cierres de cortesía que acompañan a un agradecimiento. Se retiran para
 * que «Gracias por la información» y «Gracias por los detalles» sigan
 * siendo sociales y no se confundan con una consulta comercial.
 */
const SOCIAL_FILLER_PHRASE_PATTERN =
  /\b(?:por la informacion|por los detalles|por el detalle|por la info|por la atencion|por tu ayuda|por la ayuda|por todo|por responder|por la respuesta|por el tiempo|por el servicio|por la gestion|y los detalles|y la informacion|de nada)\b/;

const CAPABILITIES_PATTERN =
  /\b(?:que puedes hacer|en que me ayudas|para que sirves|que sabes hacer)\b/;

/**
 * Señales de una petición comercial real dentro de un agradecimiento o una
 * despedida. No se aplican a los saludos: allí decide el contenido restante
 * tras retirar la cortesía, no una lista de palabras.
 */
const REQUEST_SIGNALS =
  /\b(?:quiero|quisiera|necesito|busco|buscar|buscando|comprar|compra|cotizar|cotizacion|consultar|consulto|solicito|solicitar|recomiendas|recomienda|recomiendame|muestrame|muestras|mostrar|ensename|comparar|compara|comparacion|llevar|llevo|encargar|apartar|reservar|pagar|tienen|tienes|tiene|tener|manejan|maneja|venden|vende|ofrecen|ofrece|hacen|hace|aceptan|acepta|hay|precio|precios|cuanto|cuanta|cuesta|cuestan|costo|costos|presupuesto|stock|disponible|disponibles|disponibilidad|garantia|garantias|envio|envios|entrega|entregas|descuento|descuentos|horario|horarios|sucursal|sucursales|pago|pagos|cuota|cuotas|factura|facturas|catalogo|producto|productos)\b/;

interface SocialAnalysis {
  residual: string;
  hasGreeting: boolean;
  hasThanks: boolean;
  hasFarewell: boolean;
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sustituye todas las apariciones de un patrón no global sin depender del
 * estado de `lastIndex`.
 */
function replaceAll(
  text: string,
  pattern: RegExp
): { text: string; matched: boolean } {
  const global = new RegExp(pattern.source, 'g');
  const matched = global.test(text);

  if (!matched) {
    return { text, matched: false };
  }

  global.lastIndex = 0;
  return { text: text.replace(global, ' '), matched: true };
}

/**
 * Retira la cortesía del mensaje y devuelve el contenido restante junto con
 * las intenciones sociales detectadas.
 */
function analyzeSocialMessage(normalized: string): SocialAnalysis {
  let residual = normalized;
  let hasGreeting = false;
  let hasThanks = false;
  let hasFarewell = false;

  const thanks = replaceAll(residual, THANKS_PATTERN);
  if (thanks.matched) {
    hasThanks = true;
    residual = thanks.text;
  }

  const farewell = replaceAll(residual, FAREWELL_PATTERN);
  if (farewell.matched) {
    hasFarewell = true;
    residual = farewell.text;
  }

  // Saludos encadenados al inicio: «Hola, buenos días».
  for (let guard = 0; guard < 5; guard += 1) {
    const match = residual.match(GREETING_PATTERN);

    if (!match) {
      break;
    }

    hasGreeting = true;
    residual = ` ${residual.slice(match[0].length)}`;
  }

  residual = replaceAll(residual, SOCIAL_CONVERSATIONAL_PATTERN).text;
  residual = replaceAll(residual, SOCIAL_FILLER_PATTERN).text;
  residual = replaceAll(residual, SOCIAL_FILLER_PHRASE_PATTERN).text;
  residual = residual.replace(/\s+/g, ' ').trim();

  return { residual, hasGreeting, hasThanks, hasFarewell };
}

/**
 * Indica si el mensaje es un saludo acompañado de una petición comercial.
 * En ese caso la respuesta comercial se devuelve con el prefijo C.12.
 * Solo depende del mensaje: no altera restricciones ni resultados.
 */
export function hasCommercialGreeting(text: string): boolean {
  const normalized = normalize(text);

  if (normalized.length === 0 || CAPABILITIES_PATTERN.test(normalized)) {
    return false;
  }

  const analysis = analyzeSocialMessage(normalized);

  return analysis.hasGreeting && analysis.residual.length > 0;
}

/**
 * Devuelve la intención social o `null` si el mensaje debe seguir la ruta
 * existente (comercial o no determinista).
 */
export function classifySocialMessage(text: string): SocialIntent | null {
  const normalized = normalize(text);

  if (normalized.length === 0) {
    return null;
  }

  // Un dígito suele indicar precio, presupuesto, stock o un ID de producto.
  if (/\d/.test(normalized)) {
    return null;
  }

  if (CAPABILITIES_PATTERN.test(normalized)) {
    return 'capabilities';
  }

  const analysis = analyzeSocialMessage(normalized);

  if (analysis.residual.length > 0) {
    // Un agradecimiento o una despedida con contenido comercial real no es
    // social. Un cierre de cortesía con un tema («Gracias por la información
    // sobre laptops») sí lo es.
    if (analysis.hasFarewell && !REQUEST_SIGNALS.test(analysis.residual)) {
      return 'farewell';
    }

    if (analysis.hasThanks && !REQUEST_SIGNALS.test(analysis.residual)) {
      return 'thanks';
    }

    return null;
  }

  if (analysis.hasFarewell) {
    return 'farewell';
  }

  if (analysis.hasThanks) {
    return 'thanks';
  }

  if (
    analysis.hasGreeting &&
    normalized.length <= MAX_GREETING_LENGTH
  ) {
    return 'greeting';
  }

  return null;
}
