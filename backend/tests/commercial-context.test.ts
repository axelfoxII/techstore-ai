import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LlmCompletion } from '../src/ai/deepseek.js';
import { demoProducts } from '../src/data/products.js';
import type { Product } from '../src/schemas/product.js';
import { ChatService } from '../src/services/chat.service.js';
import {
  hasAlternativeIntent,
  hasDifferentProductsIntent
} from '../src/services/commercial-constraints.js';
import { extractBrandExclusions } from '../src/services/commercial-context.js';
import {
  CommercialContextStore,
  createCommercialContext
} from '../src/services/conversation.store.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

interface ServiceOptions {
  products?: Product[];
  commercialContexts?: CommercialContextStore;
}

function serviceWith(
  script: LlmCompletion[],
  options: ServiceOptions = {}
): ChatService {
  return new ChatService({
    repository: new FakeRepository(options.products),
    llm: new ScriptedLlm(script),
    ...(options.commercialContexts !== undefined
      ? { commercialContexts: options.commercialContexts }
      : {})
  });
}

function search(args: Record<string, unknown>): LlmCompletion {
  return {
    content: null,
    toolCalls: [toolCall('search_products', args)]
  };
}

function final(content = 'Listo.'): LlmCompletion {
  return { content, toolCalls: [] };
}

function ids(products: Array<{ id: string }>): string[] {
  return products.map((product) => product.id);
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Memoria comercial estructurada por conversación', () => {
  it('1. conserva categoría y presupuesto entre turnos de la misma conversación', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 600 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_mem-01',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(first.resultType).toBe('match');
    expect(ids(first.products)).toEqual(['lap-001', 'lap-006', 'lap-008']);

    const second = await service.chat({
      conversationId: 'conv_mem-01',
      message: 'Muéstrame opciones más baratas.'
    });

    expect(second.resultType).toBe('match');
    expect(ids(second.products)).toEqual(['lap-006', 'lap-008']);
    expect(
      second.products.every((product) => product.category === 'laptop')
    ).toBe(true);
  });

  it('2. aísla la memoria de conversaciones distintas', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'monitor', maxPrice: 200 }),
      final(),
      search({ category: 'monitor' }),
      final()
    ]);

    const laptopConversation = await service.chat({
      conversationId: 'conv_iso-laptop',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    const monitorConversation = await service.chat({
      conversationId: 'conv_iso-monitor',
      message: 'Busco un monitor de máximo 200 dólares.'
    });

    expect(
      laptopConversation.products.every(
        (product) => product.category === 'laptop'
      )
    ).toBe(true);
    expect(
      monitorConversation.products.every(
        (product) => product.category === 'monitor'
      )
    ).toBe(true);
    expect(ids(monitorConversation.products).sort()).toEqual([
      'mon-001',
      'mon-006'
    ]);

    const backToLaptop = await service.chat({
      conversationId: 'conv_iso-laptop',
      message: '¿Qué más tienes?'
    });

    expect(
      backToLaptop.products.every(
        (product) => product.category === 'laptop'
      )
    ).toBe(true);
    expect(ids(backToLaptop.products)).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
  });

  it('3. expira la memoria tras treinta minutos de inactividad', async () => {
    const base = Date.parse('2026-12-15T10:00:00.000Z');
    vi.useFakeTimers();
    vi.setSystemTime(new Date(base));

    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 2000 }),
      final(),
      search({ category: 'laptop', maxPrice: 2000 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_ttl0001',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(first.products).toHaveLength(3);

    vi.setSystemTime(new Date(base + 29 * 60 * 1000));

    const beforeExpiry = await service.chat({
      conversationId: 'conv_ttl0001',
      message: 'Muéstrame laptops.'
    });

    expect(beforeExpiry.products).toHaveLength(3);
    expect(beforeExpiry.products.every((product) => product.price <= 700)).toBe(
      true
    );

    vi.setSystemTime(new Date(base + 61 * 60 * 1000));

    const afterExpiry = await service.chat({
      conversationId: 'conv_ttl0001',
      message: 'Muéstrame laptops.'
    });

    expect(
      afterExpiry.products.some((product) => product.price > 700)
    ).toBe(true);
    expect(ids(afterExpiry.products)).toContain('lap-002');
  });

  it('4. sustituye el presupuesto cuando el cliente lo cambia', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 1000 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_budget-change',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(ids(first.products)).not.toContain('lap-002');

    const second = await service.chat({
      conversationId: 'conv_budget-change',
      message: 'Mejor muéstrame laptops de hasta 1000 dólares.'
    });

    expect(ids(second.products)).toContain('lap-002');
    expect(ids(second.products)).toContain('lap-004');
    expect(second.products.every((product) => product.price <= 1000)).toBe(true);
  });

  it('5. sustituye la categoría y descarta condiciones específicas de la anterior', async () => {
    const service = serviceWith([
      search({ category: 'laptop', minRamGb: 16, maxPrice: 900 }),
      final(),
      search({ category: 'laptop', minRamGb: 16, maxPrice: 900 }),
      final()
    ]);

    await service.chat({
      conversationId: 'conv_category-change',
      message:
        'Busco una laptop de máximo 900 dólares con al menos 16 GB de RAM.'
    });

    const second = await service.chat({
      conversationId: 'conv_category-change',
      message: 'Ahora quiero monitores de máximo 300 dólares.'
    });

    expect(second.resultType).toBe('match');
    expect(
      second.products.every((product) => product.category === 'monitor')
    ).toBe(true);
    expect(ids(second.products).sort()).toEqual([
      'mon-001',
      'mon-002',
      'mon-005',
      'mon-006'
    ]);
  });

  it('6. sustituye el rango de RAM cuando el cliente lo corrige', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxRamGb: 8 }),
      final(),
      search({ category: 'laptop', minRamGb: 16 }),
      final()
    ]);

    await service.chat({
      conversationId: 'conv_ram-change',
      message: 'Busco una laptop de máximo 8 GB de RAM.'
    });

    const second = await service.chat({
      conversationId: 'conv_ram-change',
      message: 'Ahora quiero al menos 16 GB de RAM.'
    });

    expect(second.resultType).toBe('match');
    expect(
      second.products.every(
        (product) => 'ramGb' in product.specs && product.specs.ramGb >= 16
      )
    ).toBe(true);
    expect(ids(second.products)).not.toContain('lap-001');
    expect(ids(second.products)).toContain('lap-002');
  });
});

describe('Precedencia del cliente frente al modelo', () => {
  it('7. el modelo no puede ampliar el presupuesto del cliente', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 1500 }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(response.products).toHaveLength(3);
    expect(response.products.every((product) => product.price <= 700)).toBe(
      true
    );
    expect(ids(response.products)).not.toContain('lap-002');
  });

  it('8. el modelo no puede sustituir la categoría del cliente', async () => {
    const service = serviceWith([
      search({ category: 'monitor', maxPrice: 700 }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(
      response.products.every((product) => product.category === 'laptop')
    ).toBe(true);
    expect(response.products.every((product) => product.price <= 700)).toBe(
      true
    );
  });

  it('9. el modelo no puede reintroducir un presupuesto eliminado por el cliente', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop' }),
      final()
    ]);

    await service.chat({
      conversationId: 'conv_remove-budget',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    const second = await service.chat({
      conversationId: 'conv_remove-budget',
      message: 'Olvida el presupuesto y muéstrame laptops.'
    });

    expect(second.products.length).toBeGreaterThan(3);
    expect(ids(second.products)).toContain('lap-002');
    expect(
      second.products.every((product) => product.category === 'laptop')
    ).toBe(true);
  });

  it('10. la continuidad impide que el modelo amplíe restricciones anteriores', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 1500 }),
      final()
    ]);

    await service.chat({
      conversationId: 'conv_no-widen',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    const second = await service.chat({
      conversationId: 'conv_no-widen',
      message: '¿Tienes algo mejor?'
    });

    expect(second.products).toHaveLength(3);
    expect(second.products.every((product) => product.price <= 700)).toBe(true);
    expect(ids(second.products)).not.toContain('lap-002');
  });
});

describe('Disponibilidad y exclusiones', () => {
  it('11. conserva la disponibilidad en stock entre turnos', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop' }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_in-stock',
      message: 'Busco laptops disponibles de máximo 700 dólares.'
    });

    expect(ids(first.products)).toEqual(['lap-001', 'lap-006']);
    expect(first.products.every((product) => product.inStock)).toBe(true);

    const second = await service.chat({
      conversationId: 'conv_in-stock',
      message: 'Muéstrame laptops.'
    });

    expect(ids(second.products)).toEqual(['lap-001', 'lap-006']);
    expect(ids(second.products)).not.toContain('lap-008');
  });

  it('12. muestra únicamente productos agotados cuando el cliente los pide', async () => {
    const service = serviceWith([
      search({ category: 'laptop' }),
      final()
    ]);

    const response = await service.chat({
      message: 'Muéstrame laptops agotadas.'
    });

    expect(response.resultType).toBe('match');
    expect(ids(response.products)).toEqual(['lap-008']);
    expect(response.products[0]?.inStock).toBe(false);
  });

  it('13. excluye el producto rechazado y mantiene la exclusión', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 700 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_reject',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(ids(first.products)).toContain('lap-006');

    const second = await service.chat({
      conversationId: 'conv_reject',
      message: 'No me gusta la EcoBook 13.'
    });

    expect(ids(second.products)).not.toContain('lap-006');
    expect(ids(second.products)).toEqual(['lap-001', 'lap-008']);

    const third = await service.chat({
      conversationId: 'conv_reject',
      message: 'Muéstrame laptops de hasta 700 dólares.'
    });

    expect(ids(third.products)).not.toContain('lap-006');
  });

  it('14. pide aclaración cuando el rechazo es ambiguo y luego lo resuelve', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      final(),
      search({ category: 'laptop', maxPrice: 700 }),
      final()
    ]);

    await service.chat({
      conversationId: 'conv_ambiguous',
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    const ambiguous = await service.chat({
      conversationId: 'conv_ambiguous',
      message: 'No me gusta.'
    });

    expect(ambiguous.resultType).toBe('clarification');
    expect(ambiguous.products).toEqual([]);
    expect(ambiguous.message).toContain('¿A cuál');

    const resolved = await service.chat({
      conversationId: 'conv_ambiguous',
      message: 'No me gusta la EcoBook 13.'
    });

    expect(resolved.resultType).toBe('match');
    expect(ids(resolved.products)).not.toContain('lap-006');
  });
});

describe('Alternativas, conteo y almacenamiento', () => {
  it('15. las alternativas respetan las condiciones obligatorias', async () => {
    const service = serviceWith([
      search({
        category: 'laptop',
        maxPrice: 700,
        minRamGb: 16
      }),
      final()
    ]);

    const response = await service.chat({
      message:
        'Busco laptops de máximo 700 dólares con al menos 16 GB de RAM, solo disponibles. Muéstrame alternativas.'
    });

    expect(response.resultType).toBe('alternative');
    expect(response.products).toHaveLength(0);
    expect(response.alternatives.length).toBeGreaterThan(0);
    expect(
      response.alternatives.every((product) => product.category === 'laptop')
    ).toBe(true);
    expect(
      response.alternatives.every((product) => product.price <= 700)
    ).toBe(true);
    expect(
      response.alternatives.every((product) => product.inStock)
    ).toBe(true);
    expect(ids(response.alternatives)).not.toContain('lap-008');
    expect(response.message).toContain('condiciones obligatorias');
  });

  it('16. muestra como máximo ocho productos e informa el total real', async () => {
    const service = serviceWith([search({ limit: 10 }), final()]);

    const response = await service.chat({
      message: 'Muéstrame todos los productos disponibles.'
    });

    expect(response.status).toBe('ok');
    expect(response.products).toHaveLength(8);
    expect(response.message).toContain('10');
    expect(response.message).toContain('8');
  });

  it('17. la memoria del store se copia en profundidad y no se comparte entre claves', () => {
    const store = new CommercialContextStore();
    const context = createCommercialContext();

    context.constraints.category = 'laptop';
    context.constraints.maxPrice = 700;
    store.save('conv_clone_a', context);

    // Mutaciones posteriores del objeto original no deben afectar al store.
    context.constraints.maxPrice = 9999;
    context.rejectedProductIds.push('lap-001');

    const first = store.get('conv_clone_a');

    expect(first).toBeDefined();
    expect(first?.constraints).toEqual({ category: 'laptop', maxPrice: 700 });
    expect(first?.rejectedProductIds).toEqual([]);

    // Mutar la copia devuelta tampoco debe contaminar el estado guardado.
    first!.constraints.category = 'monitor';
    first!.rejectedProductIds.push('lap-002');

    const second = store.get('conv_clone_a');

    expect(second?.constraints.category).toBe('laptop');
    expect(second?.rejectedProductIds).toEqual([]);
    expect(store.get('conv_clone_b')).toBeUndefined();
  });
});

describe('TECHSTORE-COMMERCIAL-CONTEXT-02 — productos diferentes', () => {
  it('P1. excluye los productos presentados y conserva las condiciones', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 1000, limit: 3 }),
      final(),
      search({ limit: 3 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_p1-main',
      message:
        'Muéstrame laptops disponibles, de cualquier marca, con un presupuesto máximo de 1000 dólares.'
    });
    const second = await service.chat({
      conversationId: 'conv_p1-main',
      message: 'Muéstrame otras laptops, sin repetir las anteriores.'
    });

    const firstIds = ids(first.products);
    const secondIds = ids(second.products);

    expect(firstIds).toHaveLength(3);
    expect(second.resultType).toBe('match');
    expect(secondIds.length).toBeGreaterThan(0);
    expect(secondIds.filter((id) => firstIds.includes(id))).toEqual([]);
    expect(
      second.products.every(
        (product) =>
          product.category === 'laptop' &&
          product.price <= 1000 &&
          product.inStock
      )
    ).toBe(true);
  });

  it('P2. reconoce las variantes lingüísticas de productos diferentes', async () => {
    const variants = [
      'Muéstrame otras laptops.',
      'Sin repetir las anteriores.',
      'Quiero productos distintos.',
      'Muéstrame otras opciones.'
    ];

    for (const [index, message] of variants.entries()) {
      const service = serviceWith([
        search({ category: 'laptop', maxPrice: 1000, limit: 3 }),
        final(),
        search({ limit: 3 }),
        final()
      ]);
      const conversationId = `conv_p2-00${index}`;

      const first = await service.chat({
        conversationId,
        message:
          'Muéstrame laptops disponibles, de cualquier marca, con un presupuesto máximo de 1000 dólares.'
      });
      const second = await service.chat({ conversationId, message });

      const firstIds = ids(first.products);
      const secondIds = ids(second.products);

      expect(firstIds).toHaveLength(3);
      expect(secondIds.filter((id) => firstIds.includes(id))).toEqual([]);
      expect(secondIds.length).toBeGreaterThan(0);
      expect(
        second.products.every(
          (product) =>
            product.category === 'laptop' &&
            product.price <= 1000 &&
            product.inStock
        )
      ).toBe(true);
    }
  });

  it('P3. separa presentados de rechazados y no los convierte en rechazo permanente', async () => {
    const commercialContexts = new CommercialContextStore();
    const service = serviceWith(
      [
        search({ category: 'laptop', maxPrice: 700, limit: 3 }),
        final(),
        search({ limit: 3 }),
        final(),
        search({ category: 'laptop', maxPrice: 700, limit: 3 }),
        final(),
        search({ category: 'laptop', maxPrice: 1500, limit: 3 }),
        final()
      ],
      { commercialContexts }
    );

    const first = await service.chat({
      conversationId: 'conv_p3-main',
      message: 'Busco laptops disponibles de máximo 700 dólares.'
    });
    expect(ids(first.products)).toContain('lap-006');

    const second = await service.chat({
      conversationId: 'conv_p3-main',
      message: 'No me gusta la EcoBook 13. Muéstrame otras laptops.'
    });
    expect(second.products).toEqual([]);

    const stored = commercialContexts.get('conv_p3-main');
    expect(stored?.rejectedProductIds).toEqual(['lap-006']);
    expect(stored?.presentedProducts.map((product) => product.id)).toEqual(
      expect.arrayContaining(['lap-001', 'lap-006'])
    );
    expect(stored?.presentedProducts).toHaveLength(2);

    const third = await service.chat({
      conversationId: 'conv_p3-main',
      message: 'Muéstrame laptops disponibles de máximo 700 dólares.'
    });
    expect(ids(third.products)).not.toContain('lap-006');
    expect(ids(third.products)).toContain('lap-001');

    const fourth = await service.chat({
      conversationId: 'conv_p3-main',
      message: 'Olvida el presupuesto y muéstrame laptops disponibles.'
    });
    expect(ids(fourth.products)).not.toContain('lap-006');
    expect(commercialContexts.get('conv_p3-main')?.rejectedProductIds).toEqual([
      'lap-006'
    ]);
  });

  it('P4. «sin repetir» no crea una marca y las marcas válidas siguen excluyéndose', async () => {
    expect(
      extractBrandExclusions(
        'Muéstrame otras laptops, sin repetir las anteriores.'
      )
    ).toEqual([]);
    expect(extractBrandExclusions('Busco laptops sin Lenovo')).toEqual([
      'lenovo'
    ]);
    expect(extractBrandExclusions('Busco laptops que no sea Lenovo')).toEqual([
      'lenovo'
    ]);

    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 1000, limit: 4 }),
      final()
    ]);

    const response = await service.chat({
      message:
        'Busco laptops disponibles de máximo 1000 dólares, sin NovaTech.'
    });

    expect(response.products.length).toBeGreaterThan(0);
    expect(
      response.products.every((product) => product.brand !== 'NovaTech')
    ).toBe(true);
  });

  it('P5. las exclusiones están aisladas por conversationId', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 1000, limit: 3 }),
      final(),
      search({ category: 'laptop', maxPrice: 1000, limit: 1 }),
      final(),
      search({ limit: 3 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_p5-a01',
      message:
        'Muéstrame laptops disponibles de máximo 1000 dólares.'
    });
    expect(ids(first.products)).toHaveLength(3);

    const bFirst = await service.chat({
      conversationId: 'conv_p5-b01',
      message:
        'Muéstrame laptops disponibles de máximo 1000 dólares.'
    });
    expect(ids(bFirst.products)).toEqual(['lap-001']);

    const bSecond = await service.chat({
      conversationId: 'conv_p5-b01',
      message: 'Muéstrame otras laptops.'
    });

    expect(ids(bSecond.products)).not.toContain('lap-001');
    expect(ids(bSecond.products)).toContain('lap-002');
    expect(ids(bSecond.products)).toContain('lap-004');
  });

  it('P6. sin coincidencias no relaja condiciones ni reofrece productos anteriores', async () => {
    const service = serviceWith([
      search({
        category: 'laptop',
        maxPrice: 1000,
        minRamGb: 16,
        limit: 3
      }),
      final(),
      search({ limit: 3 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_p6-main',
      message:
        'Busco laptops disponibles de máximo 1000 dólares con al menos 16 GB de RAM.'
    });
    expect(ids(first.products)).toHaveLength(3);

    const second = await service.chat({
      conversationId: 'conv_p6-main',
      message: 'Muéstrame otras laptops, sin repetir las anteriores.'
    });

    expect(second.resultType).toBe('no_results');
    expect(second.products).toEqual([]);
    expect(second.alternatives).toEqual([]);
    expect(second.message).toContain('No encontré más productos');
  });

  it('P6. el fallback de alternativas no reintroduce presentados ni relaja lo obligatorio', async () => {
    const service = serviceWith([
      search({
        category: 'laptop',
        maxPrice: 1000,
        minRamGb: 16,
        limit: 3
      }),
      final(),
      search({ limit: 3 }),
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_p6-alt1',
      message:
        'Busco laptops disponibles de máximo 1000 dólares con al menos 16 GB de RAM.'
    });
    const firstIds = ids(first.products);

    const second = await service.chat({
      conversationId: 'conv_p6-alt1',
      message:
        'Muéstrame otras laptops, sin repetir las anteriores. Muéstrame alternativas.'
    });

    const alternativeIds = ids(second.alternatives);

    expect(second.resultType).toBe('alternative');
    expect(second.products).toEqual([]);
    expect(alternativeIds.length).toBeGreaterThan(0);
    expect(alternativeIds.filter((id) => firstIds.includes(id))).toEqual([]);
    expect(
      second.alternatives.every(
        (product) =>
          product.category === 'laptop' &&
          product.price <= 1000 &&
          product.inStock
      )
    ).toBe(true);
  });

  it('P7. excluye UUID completos con comparación exacta', async () => {
    const base = demoProducts.find((product) => product.category === 'laptop');
    expect(base).toBeDefined();

    const idsUuid = [
      'lap-123e4567-e89b-42d3-a456-426614174000',
      'lap-123e4567-e89b-42d3-a456-426614174001',
      'lap-123e4567-e89b-42d3-a456-426614174002'
    ];
    const products = idsUuid.map(
      (id, index): Product => ({
        ...base!,
        id,
        name: `UUID Laptop ${index + 1}`,
        price: 700 + index * 50
      })
    );

    const service = serviceWith(
      [
        search({ category: 'laptop', maxPrice: 1000, limit: 2 }),
        final(),
        search({ limit: 2 }),
        final()
      ],
      { products }
    );

    const first = await service.chat({
      conversationId: 'conv_p7-main',
      message:
        'Muéstrame laptops disponibles de máximo 1000 dólares.'
    });
    const second = await service.chat({
      conversationId: 'conv_p7-main',
      message: 'Muéstrame otras laptops.'
    });

    expect(ids(first.products)).toEqual(idsUuid.slice(0, 2));
    expect(ids(second.products)).toEqual([idsUuid[2]]);
  });

  it('R5. tampoco reintroduce un excluido mediante una ruta de detalle', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 1000, limit: 3 }),
      final(),
      {
        content: null,
        toolCalls: [toolCall('get_product_details', { id: 'lap-001' })]
      },
      final()
    ]);

    const first = await service.chat({
      conversationId: 'conv_p5b-main',
      message:
        'Muéstrame laptops disponibles de máximo 1000 dólares.'
    });
    expect(ids(first.products)).toContain('lap-001');

    const second = await service.chat({
      conversationId: 'conv_p5b-main',
      message: 'Muéstrame otras laptops.'
    });

    expect(second.resultType).toBe('no_results');
    expect(second.products).toEqual([]);
    expect(second.alternatives).toEqual([]);
  });

  it('P2/P6. la intención de productos diferentes no autoriza a relajar', () => {
    expect(hasDifferentProductsIntent('Muéstrame otras laptops')).toBe(true);
    expect(hasDifferentProductsIntent('Sin repetir las anteriores')).toBe(true);
    expect(hasDifferentProductsIntent('Quiero productos distintos')).toBe(
      true
    );
    expect(hasDifferentProductsIntent('Muéstrame otras opciones')).toBe(true);
    expect(hasDifferentProductsIntent('Que no sean los mismos')).toBe(true);
    expect(hasAlternativeIntent('Muéstrame otras laptops')).toBe(false);
    expect(hasAlternativeIntent('Muéstrame alternativas')).toBe(true);
  });
});
