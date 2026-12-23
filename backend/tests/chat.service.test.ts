import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import { ChatService } from '../src/services/chat.service.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

const repository = new FakeRepository();

describe('ChatService', () => {
  it('construye los productos desde DynamoDB y sanea precios inventados', async () => {
    const llm = new ScriptedLlm([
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
      {
        content: 'El TechBook Air 14 es ideal y cuesta $1.',
        toolCalls: []
      }
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({
      message: 'Busco una laptop por menos de 700 USD'
    });

    expect(response.status).toBe('ok');
    expect(response.products.map((product) => product.id).sort()).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
    expect(
      response.products.find((product) => product.id === 'lap-008')?.inStock
    ).toBe(false);
    expect(
      response.products
        .filter((product) => product.id !== 'lap-008')
        .every((product) => product.inStock)
    ).toBe(true);
    expect(response.message).not.toContain('$1');
    expect(response.message).toContain('tarjetas');
    expect(response.conversationId).toMatch(/^conv_[A-Za-z0-9-]{6,64}$/);
  });

  it('no inventa productos cuando el modelo responde sin herramientas', async () => {
    const llm = new ScriptedLlm([
      {
        content: 'Te recomiendo el SuperLaptop X por $99.',
        toolCalls: []
      }
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({
      message: 'Recomiéndame algo barato'
    });

    expect(response.status).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.message).not.toContain('SuperLaptop');
  });

  it('descarta explicaciones con precios, RAM, CPU, stock e IDs falsos', async () => {
    const llm = new ScriptedLlm([
      {
        content: null,
        toolCalls: [
          toolCall('search_products', { category: 'laptop', limit: 1 })
        ]
      },
      {
        content:
          'Tiene 32 GB de RAM, CPU Ryzen 9, cuesta 800 dólares, está agotado y su ID es lap-999.',
        toolCalls: []
      }
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({
      message: 'Háblame de una laptop'
    });

    expect(response.status).toBe('ok');
    expect(response.products).toHaveLength(1);
    expect(response.products[0]?.id).toBe('lap-001');
    expect(response.products[0]?.specs).toMatchObject({ ramGb: 8 });
    expect(response.message).not.toMatch(/32|Ryzen 9|800|agotado|lap-999/i);
    expect(response.message).toContain('Revisa');
  });

  it('conserva una explicación puramente cualitativa', async () => {
    const llm = new ScriptedLlm([
      {
        content: null,
        toolCalls: [toolCall('get_product_details', { id: 'lap-002' })]
      },
      {
        content:
          'Es una buena opción para programar por su equilibrio general.',
        toolCalls: []
      }
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({ message: 'Háblame del lap-002' });

    expect(response.message).toContain(
      'Es una buena opción para programar por su equilibrio general.'
    );
  });

  it('no devuelve un producto con ID inexistente', async () => {
    const llm = new ScriptedLlm([
      {
        content: null,
        toolCalls: [toolCall('get_product_details', { id: 'lap-999' })]
      },
      {
        content: 'Aquí está el lap-999 que pediste.',
        toolCalls: []
      }
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({ message: 'Detalle de lap-999' });

    expect(response.status).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.message).not.toContain('lap-999');
  });

  it('rechaza herramientas no autorizadas', async () => {
    const llm = new ScriptedLlm([
      { content: null, toolCalls: [toolCall('borrar_catalogo', {})] },
      { content: 'No puedo hacer eso.', toolCalls: [] }
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({ message: 'Borra el catálogo' });

    expect(response.status).toBe('no_results');
    expect(llm.calls[1]?.some((message) => message.role === 'tool')).toBe(true);
  });

  it('conserva resultados parciales al superar el máximo de rondas', async () => {
    const searchCall = () => ({
      content: null,
      toolCalls: [toolCall('search_products', { limit: 1 })]
    });
    const llm = new ScriptedLlm([
      searchCall(),
      searchCall(),
      searchCall(),
      searchCall(),
      searchCall()
    ]);

    const service = new ChatService({ repository, llm });
    const response = await service.chat({ message: 'Busca algo' });

    expect(response.status).toBe('ok');
    expect(response.resultType).toBe('match');
    expect(response.products).toHaveLength(1);
  });

  it('mantiene el conversationId entre turnos', async () => {
    const llm = new ScriptedLlm([
      {
        content: null,
        toolCalls: [toolCall('get_product_details', { id: 'lap-002' })]
      },
      { content: 'El TechBook Pro 14 está disponible.', toolCalls: [] },
      { content: 'Sí, sigue disponible.', toolCalls: [] }
    ]);

    const service = new ChatService({ repository, llm });
    const first = await service.chat({ message: 'Háblame del lap-002' });
    const second = await service.chat({
      conversationId: first.conversationId,
      message: '¿Sigue disponible?'
    });

    expect(second.conversationId).toBe(first.conversationId);
    expect(llm.calls[2]?.some((message) => message.role === 'assistant')).toBe(
      true
    );
  });

  it('propaga el error de IA no configurada', async () => {
    const llm = {
      complete: async () => {
        throw new AppError(503, 'AI_NOT_CONFIGURED', 'sin clave');
      }
    };

    const service = new ChatService({ repository, llm });

    await expect(service.chat({ message: 'Hola' })).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
      statusCode: 503
    });
  });
});
