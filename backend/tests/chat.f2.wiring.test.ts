import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { AppError } from '../src/errors.js';
import type {
  LlmClient,
  LlmCompletion,
  LlmMessage
} from '../src/ai/deepseek.js';
import { ChatService } from '../src/services/chat.service.js';
import {
  CLARIFICATION_TEXTS,
  STORE_SERVICE_WITH_PRODUCT_CLARIFICATION
} from '../src/services/intent-router.js';
import { ConversationStore } from '../src/services/conversation.store.js';
import { SOCIAL_REPLIES } from '../src/services/social-classifier.js';
import type { HealthCheck } from '../src/services/health.service.js';
import type { ProductRepository } from '../src/repositories/product.repository.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

const readyCheck: HealthCheck = async () => ({
  status: 'ready',
  checks: { dynamodb: { status: 'up', table: 'TechStoreProducts' } }
});

function slots(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    category: null,
    useCases: [],
    budget: null,
    preferences: [],
    productRefs: [],
    requestedAttribute: null,
    ...overrides
  };
}

function routerJson(overrides: Record<string, unknown> = {}): LlmCompletion {
  return {
    content: JSON.stringify({
      primaryIntent: 'general_question',
      intents: ['general_question'],
      confidence: 0.9,
      needsClarification: false,
      clarificationQuestion: null,
      slots: slots(),
      ...overrides
    }),
    toolCalls: []
  };
}

function textResponse(text: string): LlmCompletion {
  return { content: text, toolCalls: [] };
}

function createService(
  script: LlmCompletion[],
  options: {
    generalQuestionsEnabled?: boolean;
    socialResponsesEnabled?: boolean;
    conversations?: ConversationStore;
  } = {}
): { service: ChatService; llm: ScriptedLlm } {
  const llm = new ScriptedLlm(script);
  const service = new ChatService({
    repository: new FakeRepository(),
    llm,
    ...(options.conversations !== undefined
      ? { conversations: options.conversations }
      : {}),
    ...(options.generalQuestionsEnabled !== undefined
      ? { generalQuestionsEnabled: options.generalQuestionsEnabled }
      : {}),
    ...(options.socialResponsesEnabled !== undefined
      ? { socialResponsesEnabled: options.socialResponsesEnabled }
      : {})
  });

  return { service, llm };
}

class ThrowingLlm implements LlmClient {
  constructor(private readonly error: unknown) {}

  async complete(_messages: LlmMessage[]): Promise<LlmCompletion> {
    throw this.error;
  }
}

/**
 * Devuelve las respuestas guionizadas y lanza el error programado en la
 * posición correspondiente. Permite simular que el router responde bien y que
 * la ruta general falla después (H-01).
 */
class FailingLlm implements LlmClient {
  private index = 0;

  constructor(private readonly script: Array<LlmCompletion | Error>) {}

  async complete(_messages: LlmMessage[]): Promise<LlmCompletion> {
    const next = this.script[this.index];
    this.index += 1;

    if (next instanceof Error) {
      throw next;
    }

    return next ?? { content: null, toolCalls: [] };
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('CHAT_GENERAL_QUESTIONS_ENABLED — cableado y rollback', () => {
  it('parsea la bandera y usa false por defecto', async () => {
    vi.stubEnv('CHAT_GENERAL_QUESTIONS_ENABLED', 'true');
    vi.resetModules();
    let config = await import('../src/config/env.js');
    expect(config.env.CHAT_GENERAL_QUESTIONS_ENABLED).toBe(true);

    vi.unstubAllEnvs();
    delete process.env.CHAT_GENERAL_QUESTIONS_ENABLED;
    vi.resetModules();
    config = await import('../src/config/env.js');
    expect(config.env.CHAT_GENERAL_QUESTIONS_ENABLED).toBe(false);
  });

  it('con la bandera apagada no invoca al router ni cambia la ruta comercial', async () => {
    const { service, llm } = createService(
      [textResponse('respuesta comercial de prueba')],
      { generalQuestionsEnabled: false }
    );

    const response = await service.chat({ message: '¿Qué es un SSD NVMe?' });

    expect(llm.calls).toHaveLength(1);
    expect(llm.calls[0]?.[0]?.content).toContain('Eres TechStore AI');
    expect(llm.toolSets[0]).toHaveLength(4);
    expect(llm.options[0]).toBeUndefined();
    expect(response.resultType).toBe('no_results');
  });

  it('con la bandera activa responde una pregunta general sin herramientas', async () => {
    const { service, llm } = createService(
      [
        routerJson(),
        textResponse(
          'La RAM es la memoria de trabajo del equipo: guarda datos temporales para los programas.'
        )
      ],
      { generalQuestionsEnabled: true }
    );

    const response = await service.chat({ message: '¿Qué es la RAM?' });

    expect(response).toMatchObject({
      resultType: 'conversational',
      status: 'ok',
      products: [],
      alternatives: []
    });
    expect(response.message).toContain('memoria de trabajo');
    expect(llm.calls).toHaveLength(2);
    expect(llm.calls[0]?.[0]?.content).toContain('clasificador de intenciones');
    expect(llm.calls[1]?.[0]?.content).toContain('conversacional general');
    expect(llm.toolSets[0]).toEqual([]);
    expect(llm.toolSets[1]).toEqual([]);
  });

  it('el router no recibe el historial textual (F2 sin contexto estructurado)', async () => {
    const conversations = new ConversationStore();
    conversations.append('conv_existing123', [
      { role: 'user', content: 'historial previo del cliente' },
      { role: 'assistant', content: 'respuesta previa' }
    ]);

    const { service, llm } = createService(
      [routerJson(), textResponse('La CPU ejecuta las instrucciones.')],
      { generalQuestionsEnabled: true, conversations }
    );

    await service.chat({
      conversationId: 'conv_existing123',
      message: '¿Qué es la CPU?'
    });

    expect(llm.calls[0]).toHaveLength(2);
    expect(llm.calls[0]?.some((m) => m.content?.includes('historial previo'))).toBe(
      false
    );
  });

  it('la ruta general no consulta el catálogo ni usa herramientas', async () => {
    const guarded = new Proxy(new FakeRepository(), {
      get(target, property, receiver) {
        if (
          property === 'list' ||
          property === 'getById' ||
          property === 'getByIds'
        ) {
          return () => {
            throw new Error('la ruta general consultó el catálogo');
          };
        }

        const value = Reflect.get(target, property, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      }
    }) as ProductRepository;
    const llm = new ScriptedLlm([
      routerJson(),
      textResponse('La CPU ejecuta las instrucciones de los programas.')
    ]);
    const service = new ChatService({
      repository: guarded,
      llm,
      generalQuestionsEnabled: true
    });

    const response = await service.chat({ message: '¿Qué es la CPU?' });

    expect(response.resultType).toBe('conversational');
    expect(llm.toolSets[1]).toEqual([]);
  });

  it('pide una aclaración determinista y no consulta el catálogo', async () => {
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search']
        })
      ],
      { generalQuestionsEnabled: true }
    );

    const response = await service.chat({
      message: 'Busco una computadora para programar'
    });

    expect(response).toMatchObject({
      resultType: 'clarification',
      status: 'ok',
      products: [],
      alternatives: []
    });
    expect(response.message).toBe(CLARIFICATION_TEXTS.equipmentType);
    expect(llm.calls).toHaveLength(1);
  });

  it('conserva las herramientas en la ruta comercial', async () => {
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search'],
          slots: slots({ category: 'laptop' })
        }),
        {
          content: null,
          toolCalls: [
            toolCall('search_products', { category: 'laptop', maxPrice: 700 })
          ]
        },
        { content: null, toolCalls: [] }
      ],
      { generalQuestionsEnabled: true }
    );

    const response = await service.chat({
      message: 'Busco una laptop por menos de 700'
    });

    expect(response.resultType).toBe('match');
    expect(response.products.length).toBeGreaterThan(0);
    expect(
      response.products.every((product) => product.price <= 700)
    ).toBe(true);
    expect(llm.calls).toHaveLength(3);
    expect(llm.toolSets[1]).toHaveLength(4);
    expect(llm.toolSets[2]).toHaveLength(4);
  });

  it('una recomendación completa no pide aclaración y usa herramientas comerciales', async () => {
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'product_recommendation',
          intents: ['product_recommendation'],
          confidence: 0.92,
          slots: slots({ category: 'laptop' })
        }),
        {
          content: null,
          toolCalls: [toolCall('search_products', { category: 'laptop' })]
        },
        { content: null, toolCalls: [] }
      ],
      { generalQuestionsEnabled: true }
    );

    const response = await service.chat({
      message: '¿Me recomiendas una laptop para programar?'
    });

    expect(response.resultType).toBe('match');
    expect(response.products.length).toBeGreaterThan(0);
    expect(llm.calls).toHaveLength(3);
    expect(llm.toolSets[1]).toHaveLength(4);
  });

  it('R5: tras la aclaración de servicio continúa con la búsqueda del producto', async () => {
    const conversations = new ConversationStore();
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search'],
          slots: slots({ category: 'laptop' })
        }),
        {
          content: null,
          toolCalls: [toolCall('search_products', { category: 'laptop' })]
        },
        textResponse('Estas son las laptops disponibles.')
      ],
      { generalQuestionsEnabled: true, conversations }
    );

    const first = await service.chat({
      conversationId: 'conv_r5test01',
      message: 'Busco una laptop con garantía y quiero pagar con tarjeta'
    });

    expect(first.resultType).toBe('clarification');
    expect(first.message).toBe(STORE_SERVICE_WITH_PRODUCT_CLARIFICATION);
    expect(first.products).toEqual([]);

    const second = await service.chat({
      conversationId: 'conv_r5test01',
      message: 'sí, continúa'
    });

    // El router no gasta una llamada: la reanudación es determinista.
    expect(llm.calls).toHaveLength(3);
    expect(second.resultType).toBe('match');
    expect(second.products.length).toBeGreaterThan(0);
    expect(
      second.products.every((product) => product.category === 'laptop')
    ).toBe(true);

    // El turno comercial recibe la parte de producto, no solo «sí, continúa».
    const commercialMessages = llm.calls[1] ?? [];
    expect(
      commercialMessages[commercialMessages.length - 1]
    ).toMatchObject({
      role: 'user'
    });
    expect(
      commercialMessages[commercialMessages.length - 1]?.content
    ).toContain('Busco una laptop con garantía');
  });

  it('R5-F01: una nueva categoría en la continuación no se sustituye por la búsqueda antigua', async () => {
    const conversations = new ConversationStore();
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search'],
          slots: slots({ category: 'laptop' })
        }),
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search'],
          slots: slots({ category: 'monitor' })
        }),
        {
          content: null,
          toolCalls: [toolCall('search_products', { category: 'monitor' })]
        },
        textResponse('Estos monitores coinciden.')
      ],
      { generalQuestionsEnabled: true, conversations }
    );

    await service.chat({
      conversationId: 'conv_r5fix01',
      message: 'Busco una laptop con garantía y quiero pagar con tarjeta'
    });
    const second = await service.chat({
      conversationId: 'conv_r5fix01',
      message: 'Sí, quiero un monitor'
    });

    const commercialMessages = llm.calls[2] ?? [];

    expect(second.resultType).toBe('match');
    expect(
      second.products.every((product) => product.category === 'monitor')
    ).toBe(true);
    expect(
      commercialMessages[commercialMessages.length - 1]?.content
    ).toBe('Sí, quiero un monitor');
    expect(llm.calls).toHaveLength(4);
  });

  it('R5-F01: aplica un presupuesto nuevo compatible al continuar', async () => {
    const conversations = new ConversationStore();
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search'],
          slots: slots({ category: 'laptop' })
        }),
        {
          content: null,
          toolCalls: [
            toolCall('search_products', { category: 'laptop', maxPrice: 1000 })
          ]
        },
        textResponse('Estas laptops cumplen el presupuesto.')
      ],
      { generalQuestionsEnabled: true, conversations }
    );

    await service.chat({
      conversationId: 'conv_r5fix02',
      message: 'Busco una laptop con garantía y quiero pagar con tarjeta'
    });
    const second = await service.chat({
      conversationId: 'conv_r5fix02',
      message: 'Sí, pero que cueste menos de 800 dólares'
    });

    const commercialMessages = llm.calls[1] ?? [];
    const lastUser = commercialMessages[commercialMessages.length - 1];

    expect(second.resultType).toBe('match');
    expect(
      second.products.every(
        (product) => product.category === 'laptop' && product.price <= 800
      )
    ).toBe(true);
    expect(lastUser?.content).toContain('Busco una laptop con garantía');
    expect(lastUser?.content).toContain('menos de 800');
    expect(llm.calls).toHaveLength(3);
  });

  it('R5-F01: conserva RAM, marca y disponibilidad expresadas en la continuación', async () => {
    const conversations = new ConversationStore();
    const { service } = createService(
      [
        routerJson({
          primaryIntent: 'product_search',
          intents: ['product_search'],
          slots: slots({ category: 'laptop' })
        }),
        {
          content: null,
          toolCalls: [
            toolCall('search_products', { category: 'laptop', maxPrice: 2000 })
          ]
        },
        textResponse('Estas laptops cumplen los filtros.')
      ],
      { generalQuestionsEnabled: true, conversations }
    );

    await service.chat({
      conversationId: 'conv_r5fix03',
      message: 'Busco una laptop con garantía y quiero pagar con tarjeta'
    });
    const second = await service.chat({
      conversationId: 'conv_r5fix03',
      message:
        'Sí, con al menos 16 GB de RAM, sin NovaTech y solo disponibles'
    });

    expect(second.resultType).toBe('match');
    expect(
      second.products.every((product) => {
        const specs = product.specs as { ramGb?: number };
        return (
          product.inStock &&
          product.brand !== 'NovaTech' &&
          typeof specs.ramGb === 'number' &&
          specs.ramGb >= 16
        );
      })
    ).toBe(true);
    expect(second.products.length).toBeGreaterThan(0);
  });

  it('R5-F02: una consulta mixta con el servicio primero conserva el producto y su filtro', async () => {
    const conversations = new ConversationStore();
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'general_question',
          intents: ['general_question']
        }),
        {
          content: null,
          toolCalls: [
            toolCall('search_products', { category: 'monitor', maxPrice: 2000 })
          ]
        },
        textResponse('Estos monitores coinciden.')
      ],
      { generalQuestionsEnabled: true, conversations }
    );

    const first = await service.chat({
      conversationId: 'conv_r5fix04',
      message:
        'Quiero pagar con tarjeta, también busco un monitor de menos de 800 dólares'
    });
    const second = await service.chat({
      conversationId: 'conv_r5fix04',
      message: 'Sí, continúa'
    });

    expect(first.resultType).toBe('clarification');
    expect(first.message).toBe(STORE_SERVICE_WITH_PRODUCT_CLARIFICATION);
    expect(second.resultType).toBe('match');
    expect(
      second.products.every(
        (product) => product.category === 'monitor' && product.price <= 800
      )
    ).toBe(true);
    expect(second.products.length).toBeGreaterThan(0);
    expect(llm.calls).toHaveLength(3);
  });

  it('R5-F02: conserva el presupuesto posterior a la cláusula de servicio', async () => {
    const conversations = new ConversationStore();
    const { service } = createService(
      [
        routerJson({
          primaryIntent: 'general_question',
          intents: ['general_question']
        }),
        {
          content: null,
          toolCalls: [
            toolCall('search_products', { category: 'laptop', maxPrice: 2000 })
          ]
        },
        textResponse('Estas laptops cumplen el presupuesto.')
      ],
      { generalQuestionsEnabled: true, conversations }
    );

    const first = await service.chat({
      conversationId: 'conv_r5fix05',
      message:
        'Busco una laptop con garantía y quiero pagar con tarjeta, presupuesto máximo 1000'
    });
    const second = await service.chat({
      conversationId: 'conv_r5fix05',
      message: 'Sí, continúa'
    });

    expect(first.resultType).toBe('clarification');
    expect(first.message).toBe(STORE_SERVICE_WITH_PRODUCT_CLARIFICATION);
    expect(second.resultType).toBe('match');
    expect(
      second.products.every(
        (product) => product.category === 'laptop' && product.price <= 1000
      )
    ).toBe(true);
    expect(second.products.length).toBeGreaterThan(0);
  });

  it('resuelve un saludo con texto determinista y una sola llamada', async () => {
    const { service, llm } = createService(
      [
        routerJson({
          primaryIntent: 'greeting',
          intents: ['greeting'],
          confidence: 0.95
        })
      ],
      { generalQuestionsEnabled: true }
    );

    const response = await service.chat({ message: 'Hola, buenos días' });

    expect(response.resultType).toBe('conversational');
    expect(response.message).toBe(SOCIAL_REPLIES.greeting);
    expect(llm.calls).toHaveLength(1);
  });

  it('si el router falla pero hay señal comercial, sigue usando herramientas', async () => {
    const { service, llm } = createService(
      [
        textResponse('inválido'),
        textResponse('sigue inválido'),
        {
          content: null,
          toolCalls: [toolCall('search_products', { category: 'laptop' })]
        },
        { content: null, toolCalls: [] }
      ],
      { generalQuestionsEnabled: true }
    );

    const response = await service.chat({ message: 'Busco una laptop' });

    expect(response.resultType).toBe('match');
    expect(llm.calls).toHaveLength(4);
    expect(llm.toolSets[2]).toHaveLength(4);
  });

  it('propaga 503 si falta la clave y la pregunta general es explícita', async () => {
    const service = new ChatService({
      repository: new FakeRepository(),
      llm: new ThrowingLlm(
        new AppError(503, 'AI_NOT_CONFIGURED', 'sin clave')
      ),
      generalQuestionsEnabled: true
    });

    await expect(
      service.chat({ message: '¿Qué es un SSD?' })
    ).rejects.toMatchObject({ statusCode: 503, code: 'AI_NOT_CONFIGURED' });
  });

  it('propaga 502 UPSTREAM_ERROR en la ruta general (H-01)', async () => {
    const service = new ChatService({
      repository: new FakeRepository(),
      llm: new FailingLlm([
        routerJson(),
        new AppError(502, 'UPSTREAM_ERROR', 'caído')
      ]),
      generalQuestionsEnabled: true
    });

    await expect(
      service.chat({ message: '¿Qué es la RAM?' })
    ).rejects.toMatchObject({ statusCode: 502, code: 'UPSTREAM_ERROR' });
  });

  it('propaga 504 UPSTREAM_TIMEOUT en la ruta general (H-01)', async () => {
    const service = new ChatService({
      repository: new FakeRepository(),
      llm: new FailingLlm([
        routerJson(),
        new AppError(504, 'UPSTREAM_TIMEOUT', 'lento')
      ]),
      generalQuestionsEnabled: true
    });

    await expect(
      service.chat({ message: '¿Qué es la RAM?' })
    ).rejects.toMatchObject({ statusCode: 504, code: 'UPSTREAM_TIMEOUT' });
  });

  it('F1 conserva la precedencia cuando ambas banderas están activas', async () => {
    const { service, llm } = createService([], {
      generalQuestionsEnabled: true,
      socialResponsesEnabled: true
    });

    const response = await service.chat({ message: 'Hola' });

    expect(response.message).toBe(SOCIAL_REPLIES.greeting);
    expect(llm.calls).toHaveLength(0);
  });
});

describe('DA-04 / N11-09 / H-02 — reconducción por HTTP', () => {
  async function createHttpApp(script: LlmCompletion[]) {
    vi.stubEnv('CHAT_GENERAL_QUESTIONS_ENABLED', 'true');
    vi.resetModules();
    const { createApp } = await import('../src/app.js');

    return createApp({
      productRepository: new FakeRepository(),
      llmClient: new ScriptedLlm(script),
      healthCheck: readyCheck
    });
  }

  const cases: Array<{ message: string; text: string }> = [
    {
      message: '¿Hacen envíos?',
      text: 'No dispongo de información sobre envíos, pagos, horarios, facturas, garantías ni sucursales. Puedo ayudarte con productos del catálogo: dime la categoría (laptop, monitor, periférico o componente).'
    },
    {
      message: '¿Reparan laptops?',
      text: 'No puedo confirmar si la tienda ofrece reparaciones o mantenimiento. Puedo ayudarte a encontrar equipos y componentes del catálogo.'
    },
    {
      message: '¿Venden licencias de Windows?',
      text: 'No puedo confirmar la venta de licencias de software. Puedo ayudarte con hardware y periféricos del catálogo.'
    },
    {
      message: '¿Qué medicina tomo?',
      text: 'Puedo ayudarte con tecnología y productos de TechStore. Para temas médicos, legales o financieros, consulta con un profesional.'
    }
  ];

  it.each(cases)(
    'publica la reconducción determinista para «$message»',
    async ({ message, text }) => {
      const app = await createHttpApp([
        routerJson({
          intents: ['general_question'],
          confidence: 0.5
        })
      ]);

      const response = await request(app)
        .post('/api/chat')
        .send({ message });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        resultType: 'clarification',
        status: 'ok',
        products: [],
        alternatives: []
      });
      expect(response.body.message).toBe(text);
      expect(response.body).not.toHaveProperty('suggestedReplies');
    }
  );

  it('una pregunta general de confianza media responde por la ruta general (H-03)', async () => {
    const app = await createHttpApp([
      routerJson({
        intents: ['general_question'],
        confidence: 0.5
      }),
      textResponse(
        'La RAM es la memoria de trabajo del equipo: guarda datos temporales para los programas.'
      )
    ]);

    const response = await request(app)
      .post('/api/chat')
      .send({ message: '¿Qué es la RAM?' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      resultType: 'conversational',
      status: 'ok',
      products: [],
      alternatives: []
    });
    expect(response.body.message).toContain('memoria de trabajo');
  });
});

describe('CHAT_GENERAL_QUESTIONS_ENABLED — endpoint', () => {
  it('publica la aclaración con el contrato aditivo por HTTP', async () => {
    vi.stubEnv('CHAT_GENERAL_QUESTIONS_ENABLED', 'true');
    vi.resetModules();
    const { createApp } = await import('../src/app.js');
    const llm = new ScriptedLlm([
      routerJson({
        primaryIntent: 'product_search',
        intents: ['product_search']
      })
    ]);
    const app = createApp({
      productRepository: new FakeRepository(),
      llmClient: llm,
      healthCheck: readyCheck
    });

    const response = await request(app)
      .post('/api/chat')
      .send({ message: 'Busco una computadora para programar' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      resultType: 'clarification',
      status: 'ok',
      products: [],
      alternatives: []
    });
    expect(response.body.message).toBe(CLARIFICATION_TEXTS.equipmentType);
    expect(response.body.conversationId).toMatch(/^conv_/);
  });

  it('devuelve 502 UPSTREAM_ERROR si el proveedor falla en la ruta general (H-01)', async () => {
    vi.stubEnv('CHAT_GENERAL_QUESTIONS_ENABLED', 'true');
    vi.resetModules();
    const { createApp } = await import('../src/app.js');
    const { AppError: FreshAppError } = await import('../src/errors.js');
    const llm = new FailingLlm([
      routerJson(),
      new FreshAppError(502, 'UPSTREAM_ERROR', 'caído')
    ]);
    const app = createApp({
      productRepository: new FakeRepository(),
      llmClient: llm,
      healthCheck: readyCheck
    });

    const response = await request(app)
      .post('/api/chat')
      .send({ message: '¿Qué es la RAM?' });

    expect(response.status).toBe(502);
    expect(response.body).toMatchObject({
      status: 'error',
      code: 'UPSTREAM_ERROR'
    });
  });
});
