import { describe, expect, it, vi } from 'vitest';
import { ToolExecutor } from '../src/ai/tools.js';
import { ChatService } from '../src/services/chat.service.js';
import { ConversationStore } from '../src/services/conversation.store.js';
import { SOCIAL_PREFIX } from '../src/services/social-classifier.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

const repository = new FakeRepository();

function commercialScript() {
  return [
    {
      content: null,
      toolCalls: [
        toolCall('search_products', { category: 'laptop', limit: 3 })
      ]
    },
    { content: null, toolCalls: [] }
  ] as ConstructorParameters<typeof ScriptedLlm>[0];
}

function socialService(script: ConstructorParameters<typeof ScriptedLlm>[0] = []) {
  const llm = new ScriptedLlm(script);
  const conversations = new ConversationStore();
  const chat = new ChatService({
    repository,
    llm,
    conversations,
    socialResponsesEnabled: true
  });

  return { chat, llm, conversations };
}

describe('ChatService F1 - respuestas sociales', () => {
  it.each([
    ['Hola', 'Bienvenido a TechStore'],
    ['Buenos días', 'Bienvenido a TechStore'],
    ['Gracias', 'Con gusto'],
    ['Muchas gracias', 'Con gusto'],
    ['Hasta luego', 'Gracias por visitarnos'],
    ['Adiós', 'Gracias por visitarnos'],
    ['¿Qué puedes hacer?', 'Puedo ayudarte a buscar laptops']
  ])(
    'responde «%s» con plantilla y sin llamar al modelo',
    async (message, fragment) => {
      const { chat, llm } = socialService();

      const response = await chat.chat({ message });

      expect(response.resultType).toBe('conversational');
      expect(response.status).toBe('ok');
      expect(response.products).toEqual([]);
      expect(response.alternatives).toEqual([]);
      expect(response.message).toContain(fragment);
      expect(llm.calls).toHaveLength(0);
    }
  );

  it('conserva el conversationId y el historial entre turnos sociales', async () => {
    const { chat, conversations } = socialService();

    const first = await chat.chat({ message: 'Hola' });
    const second = await chat.chat({
      message: 'Gracias',
      conversationId: first.conversationId
    });

    expect(second.conversationId).toBe(first.conversationId);
    expect(conversations.get(first.conversationId)).toHaveLength(4);
  });

  it('no intercepta una petición comercial que empieza por saludo', async () => {
    const { chat, llm } = socialService([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', { category: 'laptop', limit: 3 })
        ]
      },
      { content: null, toolCalls: [] }
    ]);

    const response = await chat.chat({
      message: 'Hola, busco una laptop'
    });

    expect(response.resultType).toBe('match');
    expect(response.products.length).toBeGreaterThan(0);
    expect(llm.calls.length).toBeGreaterThan(0);
  });

  it('no intercepta «gracias por el stock»', async () => {
    const { chat, llm } = socialService([
      { content: 'De nada.', toolCalls: [] }
    ]);

    const response = await chat.chat({ message: 'Gracias por el stock' });

    expect(response.resultType).not.toBe('conversational');
    expect(llm.calls).toHaveLength(1);
  });

  it.each([
    ['Gracias por la información', 'Con gusto'],
    ['Gracias por los detalles', 'Con gusto'],
    ['Hasta luego, gracias por la información', 'Gracias por visitarnos']
  ])(
    'mantiene «%s» en la ruta social sin llamar al modelo',
    async (message, fragment) => {
      const { chat, llm } = socialService();

      const response = await chat.chat({ message });

      expect(response.resultType).toBe('conversational');
      expect(response.status).toBe('ok');
      expect(response.products).toEqual([]);
      expect(response.message).toContain(fragment);
      expect(response.message).not.toContain('No encontré productos');
      expect(llm.calls).toHaveLength(0);
    }
  );

  it.each([
    'Hola, ¿hacen envíos?',
    'Hola, ¿aceptan tarjeta?',
    'Buenas, ¿me recomiendas algo?',
    'Hola, ¿hacen entregas?',
    'Hola, ¿tienen garantía?',
    'Hola, ¿hay descuentos?',
    'Hola, ¿cuál es el horario?',
    'Hola, ¿dónde está la sucursal?',
    'Hola, ¿aceptan pagos con tarjeta?',
    'Hola, ¿hay cuotas?',
    'Hola, necesito factura'
  ])('envía «%s» a la ruta comercial', async (message) => {
    const { chat, llm } = socialService(commercialScript());

    const response = await chat.chat({ message });

    expect(response.resultType).not.toBe('conversational');
    expect(response.resultType).toBe('match');
    expect(response.products.length).toBeGreaterThan(0);
    expect(response.message.startsWith(SOCIAL_PREFIX)).toBe(true);
    expect(llm.calls.length).toBeGreaterThan(0);
  });

  it('no antepone el prefijo si ello truncaría el contenido comercial', async () => {
    const longExplanation = 'a'.repeat(5000);
    const { chat } = socialService([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', { category: 'laptop', limit: 1 })
        ]
      },
      { content: longExplanation, toolCalls: [] }
    ]);

    const response = await chat.chat({ message: 'Hola, busco una laptop' });

    expect(response.message.startsWith(SOCIAL_PREFIX)).toBe(false);
    expect(response.message.length).toBe(4000);
  });

  it('mantiene el comportamiento anterior con la bandera desactivada', async () => {
    const llm = new ScriptedLlm([]);
    const chat = new ChatService({ repository, llm });

    const response = await chat.chat({ message: 'Hola' });

    expect(response.resultType).not.toBe('conversational');
    expect(llm.calls).toHaveLength(1);
  });

  it('antepone el prefijo C.12 cuando hay saludo y petición comercial', async () => {
    const { chat } = socialService(commercialScript());

    const response = await chat.chat({ message: 'Hola, busco una laptop' });

    expect(response.resultType).toBe('match');
    expect(response.message.startsWith(SOCIAL_PREFIX)).toBe(true);
  });

  it('antepone el prefijo también en una consulta sin coincidencias', async () => {
    const { chat } = socialService([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', { category: 'laptop', maxPrice: 1 })
        ]
      },
      { content: null, toolCalls: [] }
    ]);

    const response = await chat.chat({
      message: 'Buenas, quisiera saber qué tienen'
    });

    expect(response.status).toBe('no_results');
    expect(response.message.startsWith(SOCIAL_PREFIX)).toBe(true);
  });

  it('no antepone el prefijo si el mensaje comercial no lleva saludo', async () => {
    const { chat } = socialService(commercialScript());

    const response = await chat.chat({ message: 'Busco una laptop' });

    expect(response.resultType).toBe('match');
    expect(response.message.startsWith(SOCIAL_PREFIX)).toBe(false);
  });

  it('no antepone el prefijo con la bandera desactivada', async () => {
    const llm = new ScriptedLlm(commercialScript());
    const chat = new ChatService({ repository, llm });

    const response = await chat.chat({ message: 'Hola, busco una laptop' });

    expect(response.resultType).toBe('match');
    expect(response.message.startsWith(SOCIAL_PREFIX)).toBe(false);
  });

  it('no ejecuta herramientas ni consulta el repositorio en la ruta social', async () => {
    const localRepository = new FakeRepository();
    const llm = new ScriptedLlm([]);
    const chat = new ChatService({
      repository: localRepository,
      llm,
      conversations: new ConversationStore(),
      socialResponsesEnabled: true
    });

    const executeSpy = vi.spyOn(ToolExecutor.prototype, 'execute');
    const getByIdSpy = vi.spyOn(localRepository, 'getById');
    const getByIdsSpy = vi.spyOn(localRepository, 'getByIds');
    const listSpy = vi.spyOn(localRepository, 'list');

    try {
      const response = await chat.chat({ message: 'Hola' });

      expect(response.resultType).toBe('conversational');
      expect(executeSpy).not.toHaveBeenCalled();
      expect(getByIdSpy).not.toHaveBeenCalled();
      expect(getByIdsSpy).not.toHaveBeenCalled();
      expect(listSpy).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
