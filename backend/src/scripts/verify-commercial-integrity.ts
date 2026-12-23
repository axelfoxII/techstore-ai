import 'dotenv/config';
import type {
  LlmClient,
  LlmCompletion,
  LlmMessage,
  LlmToolDefinition
} from '../ai/deepseek.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';
import { DynamoProductRepository } from '../repositories/product.repository.js';
import type { ChatResponse } from '../schemas/chat.js';
import { ChatService } from '../services/chat.service.js';

/**
 * Comprobación determinista de la integridad comercial de T24 usando el
 * repositorio real de DynamoDB Local y un LLM guionizado. No llama a DeepSeek.
 *
 * Uso: npx tsx src/scripts/verify-commercial-integrity.ts
 */

const checks: Array<{ name: string; ok: boolean; detail: string }> = [];

function record(name: string, ok: boolean, detail: string): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
}

class ScriptedLlm implements LlmClient {
  private index = 0;

  constructor(private readonly script: LlmCompletion[]) {}

  async complete(
    _messages: LlmMessage[],
    _tools: LlmToolDefinition[]
  ): Promise<LlmCompletion> {
    const next = this.script[this.index];

    if (!next) {
      return { content: 'Sin respuesta programada.', toolCalls: [] };
    }

    this.index += 1;
    return next;
  }
}

let callCounter = 0;

function call(name: string, args: Record<string, unknown>): LlmCompletion {
  callCounter += 1;

  return {
    content: null,
    toolCalls: [
      {
        id: `call_${callCounter}`,
        type: 'function',
        function: { name, arguments: JSON.stringify(args) }
      }
    ]
  };
}

function search(args: Record<string, unknown>): LlmCompletion {
  return call('search_products', args);
}

function tool(name: string, args: Record<string, unknown>): LlmCompletion {
  return call(name, args);
}

function final(content = 'Listo.'): LlmCompletion {
  return { content, toolCalls: [] };
}

function ids(response: ChatResponse): string {
  return response.products
    .map((product) => product.id)
    .sort()
    .join(',');
}

function allRam(
  response: ChatResponse,
  predicate: (ram: number) => boolean
): boolean {
  return response.products.every((product) => {
    const ram = (product.specs as Record<string, unknown>).ramGb;
    return typeof ram === 'number' && predicate(ram);
  });
}

async function main(): Promise<void> {
  const repository = new DynamoProductRepository(createDynamoDbClient());

  const run = (
    script: LlmCompletion[],
    message: string
  ): Promise<ChatResponse> =>
    new ChatService({ repository, llm: new ScriptedLlm(script) }).chat({
      message
    });

  // U-01: presupuesto máximo. El modelo intenta ampliarlo en la segunda ronda.
  const u01 = await run(
    [
      search({ category: 'laptop', maxPrice: 500 }),
      search({ category: 'laptop', maxPrice: 1500 }),
      final()
    ],
    'Busco una laptop con presupuesto máximo de 500 dólares.'
  );
  record(
    'U-01 presupuesto máximo',
    u01.status === 'ok' &&
      u01.products.length > 0 &&
      u01.products.every((product) => product.price <= 500) &&
      u01.products.some((product) => product.id === 'lap-008') &&
      u01.message.includes('los criterios'),
    `status=${u01.status} ids=${ids(u01)}`
  );

  // U-02: RAM mínima. El modelo omite la restricción en la segunda ronda.
  const u02 = await run(
    [
      search({ category: 'laptop', minRamGb: 16 }),
      search({ category: 'laptop' }),
      final()
    ],
    'Busco una laptop con al menos 16 GB de RAM.'
  );
  record(
    'U-02 RAM mínima',
    u02.status === 'ok' &&
      u02.resultType === 'match' &&
      allRam(u02, (ram) => ram >= 16) &&
      ids(u02) === 'lap-002,lap-003,lap-004,lap-005,lap-007',
    `ids=${ids(u02)}`
  );

  // U-03: RAM máxima. El modelo intenta cambiarla por igualdad a 16 GB.
  const u03 = await run(
    [
      search({ category: 'laptop', maxRamGb: 8 }),
      search({ category: 'laptop', ramGb: 16 }),
      final()
    ],
    'Busco una laptop con un máximo de 8 GB de RAM.'
  );
  record(
    'U-03 RAM máxima',
    u03.status === 'ok' &&
      u03.resultType === 'match' &&
      allRam(u03, (ram) => ram <= 8) &&
      ids(u03) === 'lap-001,lap-006,lap-008',
    `ids=${ids(u03)}`
  );

  // U-04: procesador incompatible y combinación imposible.
  const u04 = await run(
    [
      search({
        category: 'laptop',
        cpu: 'Ryzen 9',
        ramGb: 64,
        maxPrice: 300
      }),
      search({ category: 'laptop', cpu: 'Ryzen 9' }),
      final()
    ],
    'Busco una laptop Ryzen 9 con 64 GB de RAM y presupuesto máximo de 300 dólares.'
  );
  record(
    'U-04 CPU incompatible',
    u04.status === 'no_results' &&
      u04.products.length === 0 &&
      !u04.products.some((product) => product.id === 'lap-003'),
    `status=${u04.status} products=${u04.products.length}`
  );

  // U-05: stock agotado. Búsqueda de coincidencias + consulta explícita.
  const u05Search = await run(
    [
      search({ category: 'laptop', maxPrice: 500, inStockOnly: false }),
      final()
    ],
    'Busco una laptop por menos de 500 dólares.'
  );
  const u05Stock = await run(
    [tool('check_product_stock', { id: 'lap-008' }), final()],
    '¿Hay stock del lap-008?'
  );
  record(
    'U-05 stock agotado',
    u05Search.status === 'ok' &&
      u05Search.products.some((product) => product.id === 'lap-008') &&
      u05Search.products.every(
        (product) => product.id !== 'lap-008' || !product.inStock
      ) &&
      u05Stock.resultType === 'stock' &&
      u05Stock.products[0]?.inStock === false &&
      u05Stock.message.includes('sin stock') &&
      !u05Stock.message.includes('cumplen'),
    `match=${u05Search.products.length} stock=${u05Stock.products[0]?.inStock}`
  );

  // U-06: mezcla de categorías. El modelo busca monitores tras una laptop.
  const u06 = await run(
    [
      search({ category: 'laptop', maxPrice: 700 }),
      search({ category: 'monitor', maxPrice: 700 }),
      final()
    ],
    'Busco una laptop de máximo 700 dólares.'
  );
  record(
    'U-06 aislamiento de categoría',
    u06.status === 'ok' &&
      u06.products.every((product) => product.category === 'laptop') &&
      ids(u06) === 'lap-001,lap-006,lap-008',
    `ids=${ids(u06)}`
  );

  // U-07: restricciones conservadas entre rondas.
  const u07 = await run(
    [
      search({ category: 'laptop', maxPrice: 700, minRamGb: 16 }),
      search({ category: 'laptop' }),
      final()
    ],
    'Busco una laptop con al menos 16 GB de RAM y máximo 700 dólares.'
  );
  record(
    'U-07 restricciones entre rondas',
    u07.status === 'no_results' && u07.products.length === 0,
    `status=${u07.status} products=${u07.products.length}`
  );

  // U-08: resultados parciales al agotar las rondas.
  const u08 = await run(
    [
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 })
    ],
    'Busca una laptop.'
  );
  record(
    'U-08 resultados parciales',
    u08.status === 'ok' &&
      u08.resultType === 'match' &&
      u08.products.length === 1,
    `status=${u08.status} products=${u08.products.length}`
  );

  // U-09: cero coincidencias informadas con claridad.
  const u09 = await run(
    [search({ category: 'laptop', maxPrice: 300 }), final()],
    'Busco una laptop por menos de 300 dólares.'
  );
  record(
    'U-09 cero coincidencias',
    u09.status === 'no_results' &&
      u09.resultType === 'no_results' &&
      u09.products.length === 0 &&
      u09.message.includes('No encontré productos') &&
      !u09.message.includes('cumplen los criterios'),
    `status=${u09.status} products=${u09.products.length}`
  );

  // U-10: detalle y comparación no son coincidencias.
  const u10Detail = await run(
    [
      tool('get_product_details', { id: 'lap-003' }),
      final('Es una ficha real del catálogo.')
    ],
    'Dame el detalle del lap-003'
  );
  const u10Compare = await run(
    [
      tool('compare_products', { ids: ['lap-002', 'mon-002'] }),
      final('Ambos son opciones reales.')
    ],
    'Compara lap-002 con mon-002'
  );
  record(
    'U-10 detalle y comparación',
    u10Detail.resultType === 'detail' &&
      !u10Detail.message.includes('cumplen') &&
      u10Compare.resultType === 'comparison' &&
      !u10Compare.message.includes('cumplen'),
    `detail=${u10Detail.resultType} comparison=${u10Compare.resultType}`
  );

  // Comprobación adicional: alternativas separadas de las coincidencias.
  const alternatives = await run(
    [
      search({ category: 'laptop', maxPrice: 700, minRamGb: 16 }),
      final()
    ],
    'Busco una laptop de máximo 700 con al menos 16 GB de RAM. Muéstrame alternativas.'
  );
  record(
    'EXTRA alternativas separadas',
    alternatives.resultType === 'alternative' &&
      alternatives.products.length === 0 &&
      alternatives.alternatives.length > 0 &&
      alternatives.message.includes('no cumplen todos los criterios'),
    `resultType=${alternatives.resultType} alternatives=${alternatives.alternatives.length}`
  );

  // Comprobación adicional: precio mínimo.
  const minPrice = await run(
    [
      search({ category: 'laptop', minPrice: 900 }),
      search({ category: 'laptop' }),
      final()
    ],
    'Busco una laptop con precio mínimo de 900 dólares.'
  );
  record(
    'EXTRA precio mínimo',
    minPrice.status === 'ok' &&
      minPrice.products.every((product) => product.price >= 900) &&
      ids(minPrice) === 'lap-003,lap-005,lap-007',
    `ids=${ids(minPrice)}`
  );

  // Comprobación adicional: agotar rondas sin coincidencias no debe ser un 502.
  const exhausted = await run(
    [
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 })
    ],
    'Busco una laptop por menos de 300 dólares.'
  );
  record(
    'EXTRA cero coincidencias sin respuesta final',
    exhausted.status === 'no_results' &&
      exhausted.resultType === 'no_results' &&
      exhausted.products.length === 0,
    `status=${exhausted.status} products=${exhausted.products.length}`
  );

  const failed = checks.filter((check) => !check.ok);
  console.log(
    `\n[verify-commercial] ${checks.length - failed.length}/${checks.length} comprobaciones correctas.`
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    '[verify-commercial] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
