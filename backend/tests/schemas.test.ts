import { describe, expect, it } from 'vitest';
import { demoProducts } from '../src/data/products.js';
import { productSchema, toProductView } from '../src/schemas/product.js';

describe('catálogo de demostración', () => {
  it('contiene 24 productos válidos', () => {
    expect(demoProducts).toHaveLength(24);

    for (const product of demoProducts) {
      expect(() => productSchema.parse(product)).not.toThrow();
    }
  });

  it('respeta la distribución por categoría', () => {
    const counts = demoProducts.reduce<Record<string, number>>(
      (accumulator, product) => {
        accumulator[product.category] =
          (accumulator[product.category] ?? 0) + 1;
        return accumulator;
      },
      {}
    );

    expect(counts).toEqual({
      laptop: 8,
      monitor: 6,
      peripheral: 6,
      component: 4
    });
  });

  it('incluye exactamente dos productos agotados', () => {
    const outOfStock = demoProducts.filter((product) => product.stock === 0);
    expect(outOfStock.map((product) => product.id).sort()).toEqual([
      'lap-008',
      'per-006'
    ]);
  });

  it('deriva inStock del stock sin almacenarlo', () => {
    for (const product of demoProducts) {
      expect(toProductView(product).inStock).toBe(product.stock > 0);
      expect('inStock' in product).toBe(false);
    }
  });

  it('rechaza productos con campos desconocidos en specs', () => {
    const invalid = {
      ...demoProducts[0],
      specs: { ...demoProducts[0]!.specs, campoInventado: true }
    };

    expect(() => productSchema.parse(invalid)).toThrow();
  });

  it('acepta macOS y Windows 10 en las especificaciones de portátiles', () => {
    const laptop = demoProducts.find(
      (product) => product.category === 'laptop'
    );

    if (!laptop) {
      throw new Error('El catálogo debe incluir al menos un portátil.');
    }

    for (const os of ['macOS', 'Windows 10']) {
      const candidate = {
        ...laptop,
        specs: { ...laptop.specs, os }
      };

      expect(() => productSchema.parse(candidate)).not.toThrow();
    }
  });
});
