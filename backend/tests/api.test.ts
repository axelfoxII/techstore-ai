import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { HealthCheck } from '../src/services/health.service.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

const readyCheck: HealthCheck = async () => ({
  status: 'ready',
  checks: { dynamodb: { status: 'up', table: 'TechStoreProducts' } }
});

function buildApp(script: ConstructorParameters<typeof ScriptedLlm>[0] = []) {
  const llm = new ScriptedLlm(script);
  const app = createApp({
    productRepository: new FakeRepository(),
    llmClient: llm,
    healthCheck: readyCheck
  });

  return { app, llm };
}

describe('API REST', () => {
  it('expone liveness sin depender de DynamoDB', async () => {
    const app = createApp({
      productRepository: new FakeRepository(),
      llmClient: new ScriptedLlm([]),
      healthCheck: async () => ({
        status: 'not_ready',
        checks: {
          dynamodb: { status: 'down', table: 'TechStoreProducts' }
        }
      })
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('expone readiness con el estado de DynamoDB', async () => {
    const { app } = buildApp();
    const response = await request(app).get('/api/health/ready');

    expect(response.status).toBe(200);
    expect(response.body.checks.dynamodb.table).toBe('TechStoreProducts');
  });

  it('devuelve 503 cuando DynamoDB no está listo', async () => {
    const app = createApp({
      productRepository: new FakeRepository(),
      llmClient: new ScriptedLlm([]),
      healthCheck: async () => ({
        status: 'not_ready',
        checks: {
          dynamodb: {
            status: 'down',
            table: 'TechStoreProducts',
            detail: 'table_not_found'
          }
        }
      })
    });

    const response = await request(app).get('/api/health/ready');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('not_ready');
  });

  it('lista productos con filtros y disponibilidad', async () => {
    const { app } = buildApp();
    const response = await request(app).get(
      '/api/products?category=laptop&maxPrice=700&inStockOnly=true'
    );

    expect(response.status).toBe(200);
    expect(response.body.items.map((item: { id: string }) => item.id).sort()).toEqual([
      'lap-001',
      'lap-006'
    ]);
    expect(response.body.items.every((item: { inStock: boolean }) => item.inStock)).toBe(
      true
    );
  });

  it('aplica cpu, ramGb y screenInches en la API HTTP', async () => {
    const { app } = buildApp();

    const byCpu = await request(app).get(
      '/api/products?category=laptop&cpu=Ryzen%207&ramGb=16&maxPrice=1000&inStockOnly=true'
    );
    expect(byCpu.status).toBe(200);
    expect(byCpu.body.items.map((item: { id: string }) => item.id)).toEqual([
      'lap-002'
    ]);

    const empty = await request(app).get(
      '/api/products?category=laptop&cpu=Ryzen%207&ramGb=16&maxPrice=700&inStockOnly=true'
    );
    expect(empty.status).toBe(200);
    expect(empty.body.items).toEqual([]);

    const byScreen = await request(app).get(
      '/api/products?category=monitor&screenInches=27&inStockOnly=true'
    );
    expect(
      byScreen.body.items.map((item: { id: string }) => item.id).sort()
    ).toEqual(['mon-002', 'mon-003', 'mon-005']);
  });

  it('rechaza parámetros no admitidos y rangos invertidos', async () => {
    const { app } = buildApp();

    const unknown = await request(app).get('/api/products?foo=bar');
    expect(unknown.status).toBe(400);
    expect(unknown.body.code).toBe('VALIDATION_ERROR');

    const inverted = await request(app).get(
      '/api/products?minPrice=1000&maxPrice=100'
    );
    expect(inverted.status).toBe(400);
    expect(inverted.body.code).toBe('VALIDATION_ERROR');
  });

  it('recupera un producto por ID y distingue 404 de 400', async () => {
    const { app } = buildApp();

    const found = await request(app).get('/api/products/lap-002');
    expect(found.status).toBe(200);
    expect(found.body.price).toBe(899);

    const missing = await request(app).get('/api/products/lap-999');
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('NOT_FOUND');

    const invalid = await request(app).get('/api/products/foo');
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
  });

  it('responde al chat con productos de la base', async () => {
    const { app } = buildApp([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', {
            category: 'laptop',
            maxPrice: 700,
            inStockOnly: true
          })
        ]
      },
      { content: 'Estos equipos encajan en tu presupuesto.', toolCalls: [] }
    ]);

    const response = await request(app)
      .post('/api/chat')
      .send({ message: 'Busco una laptop por menos de 700 USD' });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(
      (response.body.products as Array<{ id: string }>)
        .map((product) => product.id)
        .sort()
    ).toEqual(['lap-001', 'lap-006', 'lap-008']);
    expect(response.body.conversationId).toMatch(/^conv_/);
  });

  it('rechaza solicitudes de chat inválidas sin llamar al modelo', async () => {
    const { app, llm } = buildApp();
    const response = await request(app)
      .post('/api/chat')
      .send({ message: '' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(llm.calls).toHaveLength(0);
  });

  it('devuelve 404 controlado para rutas inexistentes', async () => {
    const { app } = buildApp();
    const response = await request(app).get('/api/desconocido');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });
});

describe('Filtro de curvatura en la API HTTP', () => {
  it('acepta curved=true y devuelve solo monitores curvos', async () => {
    const { app } = buildApp();
    const response = await request(app).get(
      '/api/products?category=monitor&curved=true'
    );

    expect(response.status).toBe(200);
    expect(
      response.body.items.map((item: { id: string }) => item.id)
    ).toEqual(['mon-004']);
    expect(
      response.body.items.every(
        (item: { specs: { curved: boolean } }) => item.specs.curved === true
      )
    ).toBe(true);
  });

  it('acepta curved=false y devuelve solo monitores planos', async () => {
    const { app } = buildApp();
    const response = await request(app).get(
      '/api/products?category=monitor&curved=false'
    );

    expect(response.status).toBe(200);
    expect(
      response.body.items
        .map((item: { id: string }) => item.id)
        .sort()
    ).toEqual(['mon-001', 'mon-002', 'mon-003', 'mon-005', 'mon-006']);
    expect(
      response.body.items.every(
        (item: { specs: { curved: boolean } }) => item.specs.curved === false
      )
    ).toBe(true);
  });

  it('sin curved devuelve ambos tipos de monitor', async () => {
    const { app } = buildApp();
    const response = await request(app).get('/api/products?category=monitor');

    expect(response.status).toBe(200);
    expect(response.body.items).toHaveLength(6);
    expect(
      response.body.items.some(
        (item: { specs: { curved: boolean } }) => item.specs.curved === true
      )
    ).toBe(true);
    expect(
      response.body.items.some(
        (item: { specs: { curved: boolean } }) => item.specs.curved === false
      )
    ).toBe(true);
  });

  it('rechaza valores inválidos de curved', async () => {
    const { app } = buildApp();
    const response = await request(app).get(
      '/api/products?category=monitor&curved=quizas'
    );

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });
});
