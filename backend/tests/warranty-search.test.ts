import { describe, expect, it } from 'vitest';
import { demoProducts } from '../src/data/products.js';
import type { LlmCompletion } from '../src/ai/deepseek.js';
import { ChatService } from '../src/services/chat.service.js';
import { extractMessageConstraints } from '../src/services/commercial-constraints.js';
import {
  classifyStoreQuery,
  hasUnequivocalCommercialSignal
} from '../src/services/intent-router.js';
import {
  warrantyDurationMonths,
  type Product,
  type ProductWarranty
} from '../src/schemas/product.js';
import { FakeRepository, ScriptedLlm, toolCall } from './helpers.js';

function byId(id: string): Product {
  const product = demoProducts.find((candidate) => candidate.id === id);

  if (product === undefined) {
    throw new Error(`No existe el producto de prueba ${id}`);
  }

  return structuredClone(product);
}

const WARRANTY_PRODUCTS: Product[] = [
  { ...byId('lap-001'), warranty: { duration: 12, unit: 'months' } },
  { ...byId('lap-002'), warranty: { duration: 1, unit: 'years' } },
  { ...byId('lap-004'), warranty: { duration: 2, unit: 'years' } },
  { ...byId('lap-008'), warranty: { duration: 12, unit: 'months' } },
  byId('lap-006'),
  byId('mon-001'),
  { ...byId('mon-002'), warranty: { duration: 2, unit: 'years' } }
];

function search(limit = 8): LlmCompletion {
  return {
    content: null,
    toolCalls: [toolCall('search_products', { limit })]
  };
}

function final(): LlmCompletion {
  return { content: 'Listo.', toolCalls: [] };
}

async function chat(message: string) {
  const service = new ChatService({
    repository: new FakeRepository(WARRANTY_PRODUCTS),
    llm: new ScriptedLlm([search(), final()])
  });

  return service.chat({ message });
}

function ids(products: Array<{ id: string }>): string[] {
  return products.map((product) => product.id);
}

function hasWarranty(product: { warranty?: ProductWarranty }): boolean {
  return product.warranty !== undefined;
}

describe('TECHSTORE-CHAT-WARRANTY-SEARCH-01 — filtros de garantía', () => {
  it('reconoce las formulaciones de garantía solicitadas', () => {
    expect(extractMessageConstraints('¿Tienes monitores con garantía?')).toMatchObject({
      category: 'monitor',
      warranty: true
    });
    expect(extractMessageConstraints('Busco laptops con garantía')).toMatchObject({
      category: 'laptop',
      warranty: true
    });
    expect(
      extractMessageConstraints('Muéstrame productos con garantía de 2 años')
    ).toMatchObject({ warranty: true, warrantyMonths: 24 });
    expect(
      extractMessageConstraints('Busca productos con 12 meses de garantía')
    ).toMatchObject({ warranty: true, warrantyMonths: 12 });
    expect(
      extractMessageConstraints('Muéstrame productos sin garantía')
    ).toMatchObject({ warranty: false });
    expect(
      extractMessageConstraints(
        '¿Qué monitores tienen garantía de 1 año?'
      )
    ).toMatchObject({
      category: 'monitor',
      warranty: true,
      warrantyMonths: 12
    });
    expect(classifyStoreQuery('¿Qué monitores tienen garantía de 1 año?')).toBeNull();

    for (const message of [
      '¿Tienes monitores con garantía?',
      'Busco laptops con garantía',
      'Muéstrame productos con garantía de 2 años',
      'Busca productos con 12 meses de garantía',
      'Muéstrame productos sin garantía',
      '¿Qué monitores tienen garantía de 1 año?'
    ]) {
      expect(classifyStoreQuery(message)).toBeNull();
      expect(hasUnequivocalCommercialSignal(message)).toBe(true);
    }
  });

  it('reconoce productos con garantía sin exigir duración', async () => {
    const response = await chat('Muéstrame productos con garantía');

    expect(response.products.length).toBeGreaterThan(0);
    expect(response.products.every(hasWarranty)).toBe(true);
    expect(
      new Set(
        response.products.map((product) =>
          warrantyDurationMonths(product.warranty)
        )
      ).size
    ).toBeGreaterThan(1);
    expect(extractMessageConstraints('Muéstrame productos con garantía')).toMatchObject({
      warranty: true
    });
  });

  it('reconoce productos sin garantía y no los trata como garantía cero', async () => {
    const response = await chat('Muéstrame productos sin garantía');

    expect(response.products.length).toBeGreaterThan(0);
    expect(response.products.every((product) => !hasWarranty(product))).toBe(true);
    expect(ids(response.products)).toContain('lap-006');
    expect(ids(response.products)).toContain('mon-001');
    expect(extractMessageConstraints('Muéstrame productos sin garantía')).toMatchObject({
      warranty: false
    });
  });

  it('filtra por una duración específica', async () => {
    const response = await chat(
      'Muéstrame productos con garantía de 2 años'
    );

    expect(ids(response.products).sort()).toEqual(['lap-004', 'mon-002']);
    expect(
      response.products.every(
        (product) => warrantyDurationMonths(product.warranty) === 24
      )
    ).toBe(true);
  });

  it('equipara 12 meses con 1 año', async () => {
    const months = await chat('Busco laptops con 12 meses de garantía');
    const years = await chat('Busco laptops con garantía de 1 año');

    expect(ids(months.products).sort()).toEqual(ids(years.products).sort());
    expect(ids(months.products)).toContain('lap-002');
  });

  it('combina garantía con categoría', async () => {
    expect(classifyStoreQuery('¿Tienes monitores con garantía?')).toBeNull();
    expect(hasUnequivocalCommercialSignal('¿Tienes monitores con garantía?')).toBe(
      true
    );

    const response = await chat('¿Tienes monitores con garantía?');

    expect(ids(response.products)).toEqual(['mon-002']);
  });

  it('combina garantía con presupuesto', async () => {
    const response = await chat(
      'Busco laptops con garantía de máximo 700 dólares'
    );

    expect(response.products.length).toBeGreaterThan(0);
    expect(
      response.products.every(
        (product) => product.price <= 700 && hasWarranty(product)
      )
    ).toBe(true);
  });

  it('combina garantía con disponibilidad', async () => {
    const response = await chat('Busco laptops con garantía disponibles');

    expect(response.products.length).toBeGreaterThan(0);
    expect(
      response.products.every(
        (product) => product.inStock && hasWarranty(product)
      )
    ).toBe(true);
    expect(ids(response.products)).not.toContain('lap-008');
  });

  it('incluye productos antiguos sin atributo warranty en el filtro sin garantía', async () => {
    const legacy = byId('lap-006');

    expect(legacy).not.toHaveProperty('warranty');

    const response = await chat('Muéstrame productos sin garantía');

    expect(ids(response.products)).toContain(legacy.id);
  });

  it('no produce falsos positivos con garantía como verbo o pregunta de política', () => {
    expect(
      extractMessageConstraints('Quiero productos garantizados').warranty
    ).toBeUndefined();
    expect(
      extractMessageConstraints('El envío debe garantizarse').warranty
    ).toBeUndefined();
    expect(extractMessageConstraints('¿Ofrecen garantía?').warranty).toBeUndefined();
    expect(classifyStoreQuery('¿Ofrecen garantía?')).toBe('store_service');
  });

  it('conserva el comportamiento de monitores curvos junto con garantía', () => {
    const constraints = extractMessageConstraints(
      'Busco monitores curvos con garantía de 1 año'
    );

    expect(constraints.category).toBe('monitor');
    expect(constraints.curved).toBe(true);
    expect(constraints.warranty).toBe(true);
    expect(constraints.warrantyMonths).toBe(12);
  });
});
