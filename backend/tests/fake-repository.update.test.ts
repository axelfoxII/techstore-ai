import { describe, expect, it } from 'vitest';
import type { Product } from '../src/schemas/product.js';
import { FakeRepository } from './helpers.js';

function mutationOptions(product: Product) {
  return {
    expectedVersion: product.version ?? 0,
    updatedAt: '2026-12-15T00:00:00.000Z',
    updatedBy: 'test-suite'
  };
}

describe('FakeRepository.update y la unión discriminada Product', () => {
  it('actualiza especificaciones válidas de un monitor', async () => {
    const repository = new FakeRepository();
    const monitor = await repository.getById('mon-004');

    expect(monitor).not.toBeNull();

    const updated = await repository.update(
      'mon-004',
      {
        specs: { ...monitor!.specs, curved: false, refreshHz: 120 }
      },
      mutationOptions(monitor!)
    );

    expect(updated.category).toBe('monitor');
    expect(updated.specs).toMatchObject({ curved: false, refreshHz: 120 });
    expect(updated.version).toBe((monitor!.version ?? 0) + 1);
  });

  it('actualiza especificaciones válidas de otra categoría', async () => {
    const repository = new FakeRepository();
    const laptop = await repository.getById('lap-001');

    expect(laptop).not.toBeNull();

    const updated = await repository.update(
      'lap-001',
      {
        specs: { ...laptop!.specs, ramGb: 16 }
      },
      mutationOptions(laptop!)
    );

    expect(updated.category).toBe('laptop');
    expect(updated.specs).toMatchObject({ ramGb: 16 });
  });

  it('rechaza especificaciones incompatibles con la categoría', async () => {
    const repository = new FakeRepository();
    const monitor = await repository.getById('mon-001');
    const laptop = await repository.getById('lap-001');

    expect(monitor).not.toBeNull();
    expect(laptop).not.toBeNull();

    await expect(
      repository.update(
        'mon-001',
        { specs: laptop!.specs },
        mutationOptions(monitor!)
      )
    ).rejects.toThrow();
  });

  it('preserva los demás campos al actualizar solo un atributo', async () => {
    const repository = new FakeRepository();
    const original = await repository.getById('lap-002');

    expect(original).not.toBeNull();

    const updated = await repository.update(
      'lap-002',
      { price: original!.price + 50 },
      mutationOptions(original!)
    );

    expect(updated.price).toBe(original!.price + 50);
    expect(updated.name).toBe(original!.name);
    expect(updated.brand).toBe(original!.brand);
    expect(updated.category).toBe(original!.category);
    expect(updated.specs).toEqual(original!.specs);
    expect(updated.stock).toBe(original!.stock);
    expect(updated.description).toBe(original!.description);
    expect(updated.keywords).toEqual(original!.keywords);
    expect(updated.updatedBy).toBe('test-suite');
  });
});
