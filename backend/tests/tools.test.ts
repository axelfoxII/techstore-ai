import { describe, expect, it } from 'vitest';
import { ToolExecutor } from '../src/ai/tools.js';
import { FakeRepository } from './helpers.js';

describe('ToolExecutor', () => {
  const executor = new ToolExecutor(new FakeRepository());

  it('busca laptops dentro del presupuesto e incluye agotadas', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({ category: 'laptop', maxPrice: 700, inStockOnly: true })
    );

    const result = execution.result as {
      ok: boolean;
      data: { items: Array<{ id: string }>; count: number };
    };

    expect(result.ok).toBe(true);
    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'lap-001',
      'lap-006',
      'lap-008'
    ]);
    expect(execution.products).toHaveLength(3);
  });

  it('aplica cpu y ramGb: Ryzen 7 + 16 GB + máximo 700 no devuelve nada', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'laptop',
        cpu: 'Ryzen 7',
        ramGb: 16,
        maxPrice: 700,
        inStockOnly: true
      })
    );

    const result = execution.result as {
      ok: boolean;
      data: { items: Array<{ id: string }>; count: number };
    };

    expect(result.ok).toBe(true);
    expect(result.data.items).toEqual([]);
    expect(result.data.count).toBe(0);
    expect(execution.products).toEqual([]);
  });

  it('combina cpu, RAM, categoría y disponibilidad con una coincidencia real', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'laptop',
        cpu: 'Ryzen 7',
        ramGb: 16,
        maxPrice: 1000,
        inStockOnly: true
      })
    );

    const result = execution.result as {
      ok: boolean;
      data: { items: Array<{ id: string }> };
    };

    expect(result.data.items.map((item) => item.id)).toEqual(['lap-002']);
    expect(execution.products.every((product) => product.stock > 0)).toBe(
      true
    );
  });

  it('aplica screenInches de forma coherente con la categoría', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({
        category: 'monitor',
        screenInches: 27,
        inStockOnly: true
      })
    );

    const result = execution.result as {
      ok: boolean;
      data: { items: Array<{ id: string }> };
    };

    expect(result.data.items.map((item) => item.id).sort()).toEqual([
      'mon-002',
      'mon-003',
      'mon-005'
    ]);
  });

  it('recupera un producto real por ID', async () => {
    const execution = await executor.execute(
      'get_product_details',
      JSON.stringify({ id: 'lap-002' })
    );

    const result = execution.result as {
      ok: boolean;
      data: { name: string; price: number };
    };

    expect(result.ok).toBe(true);
    expect(result.data.name).toBe('TechBook Pro 14');
    expect(result.data.price).toBe(899);
  });

  it('informa stock cero sin inventar disponibilidad', async () => {
    const execution = await executor.execute(
      'check_product_stock',
      JSON.stringify({ id: 'per-006' })
    );

    const result = execution.result as {
      ok: boolean;
      data: { stock: number; inStock: boolean };
    };

    expect(result.ok).toBe(true);
    expect(result.data.stock).toBe(0);
    expect(result.data.inStock).toBe(false);
  });

  it('compara productos y reporta IDs ausentes', async () => {
    const execution = await executor.execute(
      'compare_products',
      JSON.stringify({ ids: ['lap-002', 'mon-002', 'per-999'] })
    );

    const result = execution.result as {
      ok: boolean;
      data: { items: unknown[]; missing: string[] };
    };

    expect(result.ok).toBe(true);
    expect(result.data.items).toHaveLength(2);
    expect(result.data.missing).toEqual(['per-999']);
  });

  it('rechaza argumentos inválidos sin consultar el repositorio', async () => {
    const execution = await executor.execute(
      'search_products',
      JSON.stringify({ ramGb: 'dieciséis' })
    );

    const result = execution.result as {
      ok: boolean;
      error: { code: string };
    };

    expect(result.ok).toBe(false);
    expect(result.error.code).toBe('INVALID_ARGUMENTS');
    expect(execution.products).toHaveLength(0);
  });

  it('rechaza filtros no admitidos y rangos invertidos', async () => {
    const unknown = await executor.execute(
      'search_products',
      JSON.stringify({ category: 'laptop', foo: 'bar' })
    );
    const unknownResult = unknown.result as {
      ok: boolean;
      error: { code: string };
    };

    expect(unknownResult.ok).toBe(false);
    expect(unknownResult.error.code).toBe('INVALID_ARGUMENTS');

    const inverted = await executor.execute(
      'search_products',
      JSON.stringify({ minPrice: 1000, maxPrice: 100 })
    );
    const invertedResult = inverted.result as {
      ok: boolean;
      error: { code: string };
    };

    expect(invertedResult.ok).toBe(false);
    expect(invertedResult.error.code).toBe('INVALID_ARGUMENTS');
  });

  it('rechaza herramientas no autorizadas', async () => {
    const execution = await executor.execute(
      'delete_all_products',
      JSON.stringify({})
    );

    const result = execution.result as {
      ok: boolean;
      error: { code: string };
    };

    expect(result.ok).toBe(false);
    expect(result.error.code).toBe('TOOL_NOT_ALLOWED');
  });

  it('rechaza JSON malformado', async () => {
    const execution = await executor.execute('search_products', '{no-json');

    const result = execution.result as {
      ok: boolean;
      error: { code: string };
    };

    expect(result.ok).toBe(false);
    expect(result.error.code).toBe('INVALID_ARGUMENTS');
  });
});
