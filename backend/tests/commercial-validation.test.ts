import { describe, expect, it } from 'vitest';
import type { LlmCompletion } from '../src/ai/deepseek.js';
import { ToolExecutor } from '../src/ai/tools.js';
import { ChatService } from '../src/services/chat.service.js';
import { extractMessageConstraints } from '../src/services/commercial-constraints.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

function serviceWith(script: LlmCompletion[]): ChatService {
  return new ChatService({
    repository: new FakeRepository(),
    llm: new ScriptedLlm(script)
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

describe('Validación comercial T24', () => {
  it('U-01: respeta el presupuesto máximo e incluye agotados', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 500 }),
      search({ category: 'laptop', maxPrice: 1500 }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop con presupuesto máximo de 500 dólares.'
    });

    expect(response.status).toBe('ok');
    expect(response.resultType).toBe('match');
    expect(response.products.map((product) => product.id)).toEqual(['lap-008']);
    expect(response.products.every((product) => product.price <= 500)).toBe(
      true
    );
    expect(response.products[0]?.inStock).toBe(false);
    expect(response.message).toContain('cumple los criterios');
  });

  it('U-02: no publica productos por debajo de la RAM mínima', async () => {
    const service = serviceWith([
      search({ category: 'laptop', minRamGb: 16 }),
      search({ category: 'laptop' }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop con al menos 16 GB de RAM.'
    });

    expect(response.status).toBe('ok');
    expect(response.resultType).toBe('match');
    expect(
      response.products.every(
  (product) =>
    'ramGb' in product.specs && product.specs.ramGb >= 16
)
    ).toBe(true);
    expect(response.products.map((product) => product.id).sort()).toEqual([
      'lap-002',
      'lap-003',
      'lap-004',
      'lap-005',
      'lap-007'
    ]);
    expect(response.products.map((product) => product.id)).not.toContain(
      'lap-001'
    );
  });

  it('U-03: no publica productos por encima de la RAM máxima', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxRamGb: 8 }),
      search({ category: 'laptop', ramGb: 16 }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop con un máximo de 8 GB de RAM.'
    });

    expect(response.status).toBe('ok');
    expect(response.resultType).toBe('match');
    expect(
      response.products.every(
        (product) =>
  'ramGb' in product.specs && product.specs.ramGb <= 8
      )
    ).toBe(true);
    expect(response.products.map((product) => product.id).sort()).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
  });

  it('U-04: no publica productos con un procesador incompatible', async () => {
    const service = serviceWith([
      search({
        category: 'laptop',
        cpu: 'Ryzen 9',
        ramGb: 64,
        maxPrice: 300
      }),
      search({ category: 'laptop', cpu: 'Ryzen 9' }),
      final()
    ]);

    const response = await service.chat({
      message:
        'Busco una laptop Ryzen 9 con 64 GB de RAM y presupuesto máximo de 300 dólares.'
    });

    expect(response.status).toBe('no_results');
    expect(response.resultType).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.products.map((product) => product.id)).not.toContain(
      'lap-003'
    );
  });

  it('U-05: incluye agotados como coincidencia e informa su disponibilidad', async () => {
    const matching = serviceWith([
      search({ category: 'laptop', maxPrice: 500, inStockOnly: false }),
      final()
    ]);

    const matchingResponse = await matching.chat({
      message: 'Busco una laptop por menos de 500 dólares.'
    });

    expect(matchingResponse.status).toBe('ok');
    expect(matchingResponse.resultType).toBe('match');
    expect(
      matchingResponse.products.map((product) => product.id)
    ).toContain('lap-008');
    expect(
      matchingResponse.products.find((product) => product.id === 'lap-008')
        ?.inStock
    ).toBe(false);

    const stock = serviceWith([
      {
        content: null,
        toolCalls: [toolCall('check_product_stock', { id: 'lap-008' })]
      },
      final()
    ]);

    const stockResponse = await stock.chat({
      message: '¿Hay stock del lap-008?'
    });

    expect(stockResponse.resultType).toBe('stock');
    expect(stockResponse.products.map((product) => product.id)).toEqual([
      'lap-008'
    ]);
    expect(stockResponse.products[0]?.inStock).toBe(false);
    expect(stockResponse.message).toContain('sin stock');
    expect(stockResponse.message).not.toContain('cumplen');
  });

  it('U-06: una búsqueda de laptops no mezcla otras categorías', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700 }),
      search({ category: 'monitor', maxPrice: 700 }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop de máximo 700 dólares.'
    });

    expect(response.status).toBe('ok');
    expect(
      response.products.every((product) => product.category === 'laptop')
    ).toBe(true);
    expect(response.products.map((product) => product.id).sort()).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
    expect(
      response.products.some((product) => product.id.startsWith('mon-'))
    ).toBe(false);
  });

  it('U-07: conserva las restricciones obligatorias entre rondas', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700, minRamGb: 16 }),
      search({ category: 'laptop' }),
      final()
    ]);

    const response = await service.chat({
      message:
        'Busco una laptop con al menos 16 GB de RAM y máximo 700 dólares.'
    });

    expect(response.status).toBe('no_results');
    expect(response.resultType).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.products.map((product) => product.id)).not.toContain(
      'lap-006'
    );
  });

  it('U-08: conserva los resultados parciales al agotar las rondas', async () => {
    const service = serviceWith([
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 }),
      search({ category: 'laptop', limit: 1 })
    ]);

    const response = await service.chat({ message: 'Busca una laptop.' });

    expect(response.status).toBe('ok');
    expect(response.resultType).toBe('match');
    expect(response.products).toHaveLength(1);
    expect(response.message).toContain('Encontré');
  });

  it('U-09: informa claramente cuando no hay coincidencias', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 300 }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop por menos de 300 dólares.'
    });

    expect(response.status).toBe('no_results');
    expect(response.resultType).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.message).toContain('No encontré productos');
    expect(response.message).not.toContain('cumplen los criterios');
  });

  it('U-10: el detalle y la comparación no se presentan como coincidencias', async () => {
    const detail = serviceWith([
      {
        content: null,
        toolCalls: [toolCall('get_product_details', { id: 'lap-003' })]
      },
      final('Es una ficha real del catálogo.')
    ]);

    const detailResponse = await detail.chat({
      message: 'Dame el detalle del lap-003'
    });

    expect(detailResponse.resultType).toBe('detail');
    expect(detailResponse.products.map((product) => product.id)).toEqual([
      'lap-003'
    ]);
    expect(detailResponse.message).toContain('Ficha del producto solicitado');
    expect(detailResponse.message).not.toContain('cumplen');

    const comparison = serviceWith([
      {
        content: null,
        toolCalls: [
          toolCall('compare_products', { ids: ['lap-002', 'mon-002'] })
        ]
      },
      final('Ambos son opciones reales.')
    ]);

    const comparisonResponse = await comparison.chat({
      message: 'Compara lap-002 con mon-002'
    });

    expect(comparisonResponse.resultType).toBe('comparison');
    expect(
      comparisonResponse.products.map((product) => product.id).sort()
    ).toEqual(['lap-002', 'mon-002']);
    expect(comparisonResponse.message).toContain('Comparación');
    expect(comparisonResponse.message).not.toContain('cumplen');
  });
});

describe('Pruebas adicionales de integridad comercial', () => {
  it('EXTRA-01: no publica productos por debajo del precio mínimo', async () => {
    const service = serviceWith([
      search({ category: 'laptop', minPrice: 900 }),
      search({ category: 'laptop' }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco una laptop con precio mínimo de 900 dólares.'
    });

    expect(response.status).toBe('ok');
    expect(response.resultType).toBe('match');
    expect(response.products.every((product) => product.price >= 900)).toBe(
      true
    );
    expect(response.products.map((product) => product.id).sort()).toEqual([
      'lap-003',
      'lap-005',
      'lap-007'
    ]);
  });
});


describe('Filtro de curvatura de monitores', () => {
  const executor = new ToolExecutor(new FakeRepository());

  it('devuelve únicamente monitores curvos cuando curved=true', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'monitor',
        curved: true,
        inStockOnly: true
      })
    );

    const result = execution.result as {
      data: {
        items: Array<{ id: string; specs: { curved: boolean } }>;
      };
    };

    expect(result.data.items.map((item) => item.id)).toEqual(['mon-004']);
    expect(
      result.data.items.every((item) => item.specs.curved === true)
    ).toBe(true);
  });

  it('devuelve únicamente monitores planos cuando curved=false', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'monitor',
        curved: false,
        inStockOnly: true
      })
    );

    const result = execution.result as {
      data: {
        items: Array<{ id: string; specs: { curved: boolean } }>;
      };
    };

    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'mon-001',
      'mon-002',
      'mon-003',
      'mon-005',
      'mon-006'
    ]);

    expect(
      result.data.items.every((item) => item.specs.curved === false)
    ).toBe(true);
  });
});

describe('Filtros minRamGb y maxRamGb', () => {
  const executor = new ToolExecutor(new FakeRepository());

  it('aplica un mínimo inclusivo de RAM', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'laptop',
        minRamGb: 16,
        inStockOnly: true
      })
    );
    const result = execution.result as {
      data: { items: Array<{ id: string; specs: { ramGb: number } }> };
    };

    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'lap-002',
      'lap-003',
      'lap-004',
      'lap-005',
      'lap-007'
    ]);
    expect(
      result.data.items.every((item) => item.specs.ramGb >= 16)
    ).toBe(true);
  });

  it('aplica un máximo inclusivo de RAM', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'laptop',
        maxRamGb: 8,
        inStockOnly: true
      })
    );
    const result = execution.result as {
      data: { items: Array<{ id: string; specs: { ramGb: number } }> };
    };

    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
    expect(
      result.data.items.every((item) => item.specs.ramGb <= 8)
    ).toBe(true);
  });

  it('mantiene ramGb como igualdad exacta', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'laptop',
        ramGb: 16,
        inStockOnly: true
      })
    );
    const result = execution.result as {
      data: { items: Array<{ id: string; specs: { ramGb: number } }> };
    };

    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'lap-002',
      'lap-004',
      'lap-005'
    ]);
    expect(
      result.data.items.every((item) => item.specs.ramGb === 16)
    ).toBe(true);
  });

  it('acepta inStockOnly=false sin recortar agotados', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'laptop',
        maxPrice: 700,
        inStockOnly: false
      })
    );
    const result = execution.result as {
      data: { items: Array<{ id: string }>; adjusted: boolean };
    };

    expect(result.data.adjusted).toBe(false);
    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
  });
});


describe('Alternativas y truncado', () => {
  it('separa las alternativas y las etiqueta como no cumplidoras', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 700, minRamGb: 16 }),
      final()
    ]);

    const response = await service.chat({
      message:
        'Busco una laptop de máximo 700 con al menos 16 GB de RAM. Muéstrame alternativas.'
    });

    expect(response.resultType).toBe('alternative');
    expect(response.status).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.alternatives.length).toBeGreaterThan(0);
    expect(response.message).toContain('no cumplen todos los criterios');
  });

  it('informa cero coincidencias aunque se agoten las rondas', async () => {
    const service = serviceWith([
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 }),
      search({ category: 'laptop', maxPrice: 300 })
    ]);

    const response = await service.chat({
      message: 'Busco una laptop por menos de 300 dólares.'
    });

    expect(response.status).toBe('no_results');
    expect(response.resultType).toBe('no_results');
    expect(response.products).toHaveLength(0);
    expect(response.message).toContain('No encontré productos');
  });

  it('trunca a ocho productos e informa el total real', async () => {
    const service = serviceWith([search({ limit: 10 }), final()]);

    const response = await service.chat({
      message: 'Muéstrame todos los productos disponibles.'
    });

    expect(response.status).toBe('ok');
    expect(response.products).toHaveLength(8);
    expect(response.message).toContain('10');
    expect(response.message).toContain('8');
  });
});

describe('Extracción de la intención de curvatura', () => {
  it('interpreta "monitor curvo" como curvatura positiva', () => {
    expect(extractMessageConstraints('Quiero un monitor curvo').curved).toBe(
      true
    );
    expect(
      extractMessageConstraints('Busco monitores con pantalla curva').curved
    ).toBe(true);
  });

  it('interpreta "monitor plano" como curvatura negativa', () => {
    expect(extractMessageConstraints('Busco un monitor plano').curved).toBe(
      false
    );
    expect(
      extractMessageConstraints('Prefiero monitores con pantalla plana').curved
    ).toBe(false);
  });

  it('no genera restricción cuando no se menciona la curvatura', () => {
    expect(
      extractMessageConstraints('Busco un monitor de 27 pulgadas').curved
    ).toBeUndefined();
  });

  it('no genera restricción cuando se mencionan ambas opciones', () => {
    expect(
      extractMessageConstraints(
        'Busco un monitor curvo o plano, me da igual'
      ).curved
    ).toBeUndefined();
  });

  it('no interpreta una negación como preferencia positiva', () => {
    expect(
      extractMessageConstraints('No quiero un monitor curvo').curved
    ).toBeUndefined();
    expect(
      extractMessageConstraints('Busco algo sin pantalla curva').curved
    ).toBeUndefined();
    expect(
      extractMessageConstraints('No me interesan los monitores planos').curved
    ).toBeUndefined();
  });

  it('no aplica curvatura a categorías incompatibles', () => {
    expect(
      extractMessageConstraints('Busco una laptop con pantalla curva').curved
    ).toBeUndefined();
    expect(
      extractMessageConstraints('Quiero un teclado curvo').curved
    ).toBeUndefined();
  });
});

describe('Filtro de curvatura: repositorio y precedencia', () => {
  it('sin filtro devuelve monitores curvos y planos', async () => {
    const executor = new ToolExecutor(new FakeRepository());
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({ category: 'monitor' })
    );

    const result = execution.result as {
      data: { items: Array<{ id: string; specs: { curved: boolean } }> };
    };
    const ids = result.data.items.map((item) => item.id);

    expect(ids).toContain('mon-004');
    expect(ids).toContain('mon-001');
    expect(
      result.data.items.some((item) => item.specs.curved === true)
    ).toBe(true);
    expect(
      result.data.items.some((item) => item.specs.curved === false)
    ).toBe(true);
  });

  it('la petición original prevalece sobre argumentos incompatibles del modelo', async () => {
    const service = serviceWith([
      search({ category: 'monitor', curved: false }),
      final()
    ]);

    const response = await service.chat({
      message: 'Quiero ver monitores curvos.'
    });

    expect(response.resultType).toBe('match');
    expect(response.products.map((product) => product.id)).toEqual(['mon-004']);
    expect(
      response.products.every(
        (product) => product.category === 'monitor' && product.specs.curved
      )
    ).toBe(true);
  });

  it('un monitor que no cumple la curvatura no aparece en los resultados', async () => {
    const service = serviceWith([
      search({ category: 'monitor', curved: true }),
      final()
    ]);

    const response = await service.chat({
      message: 'Busco monitores curvos.'
    });

    expect(response.products.map((product) => product.id)).toEqual(['mon-004']);
    expect(response.products.map((product) => product.id)).not.toContain(
      'mon-001'
    );
  });

  it('las búsquedas de otras categorías no se ven afectadas por la curvatura', async () => {
    const service = serviceWith([
      search({ category: 'monitor', curved: true }),
      final()
    ]);

    const response = await service.chat({
      message: 'Quiero una laptop con pantalla curva.'
    });

    expect(response.resultType).toBe('match');
    expect(response.products.every((product) => product.category === 'laptop')).toBe(
      true
    );
    expect(response.products.length).toBeGreaterThan(0);
  });
});
