import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { HealthCheck } from '../src/services/health.service.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

const readyCheck: HealthCheck = async () => ({
  status: 'ready',
  checks: { dynamodb: { status: 'up', table: 'TechStoreProducts' } }
});

async function loadApp(enabled: 'true' | 'false') {
  vi.stubEnv('CHAT_SOCIAL_ENABLED', enabled);
  vi.resetModules();
  const { createApp } = await import('../src/app.js');
  const llm = new ScriptedLlm([]);
  const app = createApp({
    productRepository: new FakeRepository(),
    llmClient: llm,
    healthCheck: readyCheck
  });

  return { app, llm };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('CHAT_SOCIAL_ENABLED - cableado env -> ChatService', () => {
  it('parsea CHAT_SOCIAL_ENABLED=true desde el entorno', async () => {
    vi.stubEnv('CHAT_SOCIAL_ENABLED', 'true');
    vi.resetModules();

    const { env } = await import('../src/config/env.js');

    expect(env.CHAT_SOCIAL_ENABLED).toBe(true);
  });

  it('usa false por defecto si la variable no existe', async () => {
    const previous = process.env.CHAT_SOCIAL_ENABLED;
    delete process.env.CHAT_SOCIAL_ENABLED;
    vi.resetModules();

    try {
      const { env } = await import('../src/config/env.js');
      expect(env.CHAT_SOCIAL_ENABLED).toBe(false);
    } finally {
      if (previous === undefined) {
        delete process.env.CHAT_SOCIAL_ENABLED;
      } else {
        process.env.CHAT_SOCIAL_ENABLED = previous;
      }
    }
  });

  it('con false conserva el comportamiento anterior en el endpoint', async () => {
    const { app, llm } = await loadApp('false');

    const response = await request(app)
      .post('/api/chat')
      .send({ message: 'Hola' });

    expect(response.status).toBe(200);
    expect(response.body.resultType).not.toBe('conversational');
    expect(llm.calls).toHaveLength(1);
  });

  it('con true responde social sin llamar al modelo y conserva el contrato', async () => {
    const { app, llm } = await loadApp('true');

    const response = await request(app)
      .post('/api/chat')
      .send({ message: 'Hola' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      resultType: 'conversational',
      status: 'ok',
      products: [],
      alternatives: []
    });
    expect(response.body.conversationId).toMatch(/^conv_/);
    expect(typeof response.body.message).toBe('string');
    expect(llm.calls).toHaveLength(0);
  });

  it('con true mantiene la ruta comercial y antepone el prefijo C.12', async () => {
    vi.stubEnv('CHAT_SOCIAL_ENABLED', 'true');
    vi.resetModules();
    const { createApp } = await import('../src/app.js');
    const llm = new ScriptedLlm([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', { category: 'laptop', limit: 3 })
        ]
      },
      { content: null, toolCalls: [] }
    ]);
    const app = createApp({
      productRepository: new FakeRepository(),
      llmClient: llm,
      healthCheck: readyCheck
    });

    const response = await request(app)
      .post('/api/chat')
      .send({ message: 'Hola, busco una laptop' });

    expect(response.status).toBe(200);
    expect(response.body.resultType).toBe('match');
    expect(response.body.products.length).toBeGreaterThan(0);
    expect(response.body.message.startsWith('¡Hola!')).toBe(true);
  });
});
