import 'dotenv/config';
import request from 'supertest';
import { createApp } from '../app.js';
import type {
  LlmClient,
  LlmCompletion,
  LlmMessage,
  LlmToolDefinition
} from '../ai/deepseek.js';
import { ToolExecutor } from '../ai/tools.js';
import { createDynamoDbClient } from '../repositories/dynamodb.js';
import { DynamoProductRepository } from '../repositories/product.repository.js';
import { ChatService } from '../services/chat.service.js';
import type { Product } from '../schemas/product.js';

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

function compareCall(id: string, ids: string[]): LlmCompletion {
  return {
    content: null,
    toolCalls: [
      {
        id,
        type: 'function',
        function: {
          name: 'compare_products',
          arguments: JSON.stringify({ ids })
        }
      }
    ]
  };
}

function signature(product: Product): string {
  return JSON.stringify({
    id: product.id,
    name: product.name,
    price: product.price,
    stock: product.stock,
    specs: product.specs
  });
}

async function main(): Promise<void> {
  const repository = new DynamoProductRepository(createDynamoDbClient());
  const executor = new ToolExecutor(repository);

  const service = new ChatService({
    repository,
    llm: new ScriptedLlm([
      compareCall('call_valid', ['lap-002', 'mon-002']),
      {
        content:
          'Ambos son buenos, pero uno cuesta 1 USD y el otro tiene 64 GB de RAM.',
        toolCalls: []
      },
      compareCall('call_missing', ['lap-002', 'lap-999']),
      { content: 'El lap-999 también existe y está agotado.', toolCalls: [] },
      compareCall('call_invalid', ['lap-002']),
      { content: 'Comparación lista.', toolCalls: [] }
    ])
  });

  const valid = await service.chat({
    message: 'Compara lap-002 con mon-002'
  });
  const validIds = valid.products.map((product) => product.id).sort();

  record(
    'chat compare_products (2 IDs reales)',
    valid.status === 'ok' && validIds.join(',') === 'lap-002,mon-002',
    `status=${valid.status} ids=${validIds.join(',')}`
  );

  const real = await repository.getByIds(['lap-002', 'mon-002']);
  const realById = new Map(real.map((product) => [product.id, signature(product)]));
  const matchesReality = valid.products.every(
    (product) => realById.get(product.id) === signature(product as Product)
  );

  record(
    'datos estructurados coinciden con DynamoDB',
    matchesReality && real.length === 2,
    `${real.length} fila(s) leídas de DynamoDB`
  );

  record(
    'texto del modelo no introduce hechos falsos',
    !/1 USD|64 GB/i.test(valid.message),
    `message="${valid.message.replace(/\n+/g, ' ').slice(0, 120)}"`
  );

  const missing = await service.chat({
    message: 'Compara lap-002 con lap-999'
  });

  record(
    'chat compare_products con ID inexistente',
    missing.status === 'ok' &&
      missing.products.map((product) => product.id).join(',') === 'lap-002' &&
      !missing.message.includes('lap-999'),
    `ids=${missing.products.map((product) => product.id).join(',')}`
  );

  const invalid = await service.chat({
    message: 'Compara solo lap-002'
  });

  record(
    'chat compare_products con entrada inválida',
    invalid.status === 'no_results' && invalid.products.length === 0,
    `status=${invalid.status} products=${invalid.products.length}`
  );

  const directInvalid = await executor.execute(
    'compare_products',
    JSON.stringify({ ids: ['lap-002'] })
  );
  const directInvalidResult = directInvalid.result as {
    ok: boolean;
    error?: { code: string };
  };

  record(
    'validación de argumentos (1 ID)',
    directInvalidResult.ok === false &&
      directInvalidResult.error?.code === 'INVALID_ARGUMENTS' &&
      directInvalid.products.length === 0,
    `code=${directInvalidResult.error?.code ?? 'none'}`
  );

  const directMissing = await executor.execute(
    'compare_products',
    JSON.stringify({ ids: ['lap-002', 'lap-999'] })
  );
  const directMissingResult = directMissing.result as {
    ok: boolean;
    data: { missing: string[] };
  };

  record(
    'herramienta reporta IDs ausentes',
    directMissingResult.ok === true &&
      directMissingResult.data.missing.join(',') === 'lap-999' &&
      directMissing.products.length === 1,
    `missing=${directMissingResult.data.missing.join(',')}`
  );

  const strict = await repository.list({
    category: 'laptop',
    cpu: 'Ryzen 7',
    ramGb: 16,
    maxPrice: 700,
    inStockOnly: true,
    limit: 5
  });
  const relaxed = await repository.list({
    category: 'laptop',
    cpu: 'Ryzen 7',
    ramGb: 16,
    inStockOnly: true,
    limit: 5
  });

  record(
    'DynamoDB: Ryzen 7 + 16 GB + máx. 700 no devuelve incumplidores',
    strict.items.length === 0,
    `${strict.items.length} resultado(s)`
  );

  record(
    'DynamoDB: Ryzen 7 + 16 GB devuelve lap-002 sin incumplidores',
    relaxed.items.some((product) => product.id === 'lap-002') &&
      relaxed.items.every((product) => {
        const specs = product.specs as Record<string, unknown>;
        return (
          typeof specs.cpu === 'string' &&
          specs.cpu.toLowerCase().includes('ryzen 7') &&
          specs.ramGb === 16 &&
          product.stock > 0
        );
      }),
    relaxed.items.map((product) => product.id).join(',')
  );

  const paginated = await repository.list({
    category: 'laptop',
    cpu: 'Core i7',
    ramGb: 32,
    inStockOnly: true,
    limit: 1
  });

  record(
    'DynamoDB: paginación encuentra una coincidencia fuera de la primera página',
    paginated.items.length === 1 && paginated.items[0]?.id === 'lap-007',
    paginated.items.map((product) => product.id).join(',')
  );

  const app = createApp({
    productRepository: repository,
    llmClient: new ScriptedLlm([])
  });
  const httpFiltered = await request(app).get(
    '/api/products?category=laptop&cpu=Ryzen%207&ramGb=16&maxPrice=700&inStockOnly=true'
  );
  const httpUnknown = await request(app).get('/api/products?foo=bar');

  record(
    'HTTP + DynamoDB: mismos filtros, mismo resultado vacío',
    httpFiltered.status === 200 && httpFiltered.body.items.length === 0,
    `status=${httpFiltered.status} items=${httpFiltered.body.items.length}`
  );

  record(
    'HTTP: parámetro no admitido rechazado',
    httpUnknown.status === 400 && httpUnknown.body.code === 'VALIDATION_ERROR',
    `status=${httpUnknown.status} code=${String(httpUnknown.body.code)}`
  );

  const chatApp = createApp({
    productRepository: repository,
    llmClient: new ScriptedLlm([
      compareCall('call_http', ['lap-002', 'mon-002']),
      {
        content: 'Uno cuesta 1 USD y el otro tiene 64 GB de RAM.',
        toolCalls: []
      }
    ])
  });
  const httpChat = await request(chatApp)
    .post('/api/chat')
    .send({ message: 'Compara lap-002 con mon-002' });

  record(
    'POST /api/chat + compare_products + DynamoDB',
    httpChat.status === 200 &&
      httpChat.body.status === 'ok' &&
      httpChat.body.products
        .map((product: { id: string }) => product.id)
        .sort()
        .join(',') === 'lap-002,mon-002',
    `status=${httpChat.status} ids=${httpChat.body.products
      ?.map((product: { id: string }) => product.id)
      .sort()
      .join(',')}`
  );

  record(
    'POST /api/chat descarta hechos falsos del modelo',
    !/1 USD|64 GB/i.test(String(httpChat.body.message)),
    `message="${String(httpChat.body.message)
      .replace(/\n+/g, ' ')
      .slice(0, 100)}"`
  );

  const failed = checks.filter((check) => !check.ok);
  console.log(
    `\n[db:verify-chat] ${checks.length - failed.length}/${checks.length} comprobaciones correctas.`
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    '[db:verify-chat] Error:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
