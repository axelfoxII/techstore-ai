import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import { CatalogCategoryService } from '../src/services/catalog-category.service.js';
import { FakeRepository } from './helpers.js';
import { InMemoryCatalogCategoryRepository } from './fakes-catalog-category.js';

interface Harness {
  categories: InMemoryCatalogCategoryRepository;
  products: FakeRepository;
  service: CatalogCategoryService;
}

function build(): Harness {
  const categories = new InMemoryCatalogCategoryRepository();
  const products = new FakeRepository();
  let sequence = 0;
  const service = new CatalogCategoryService(
    categories,
    products,
    () => new Date('2026-02-01T00:00:00.000Z'),
    () =>
      `cat-00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`
  );

  return { categories, products, service };
}

function expectAppError(error: unknown, statusCode: number): AppError {
  expect(error).toBeInstanceOf(AppError);
  const appError = error as AppError;
  expect(appError.statusCode).toBe(statusCode);
  return appError;
}

describe('CatalogCategoryService', () => {
  it('expone «Sin categoría» como registro reservado permanente', async () => {
    const { service } = build();

    const page = await service.list({ limit: 20 });
    const reserved = page.items.find((item) => item.id === 'uncategorized');

    expect(reserved).toMatchObject({
      name: 'Sin categoría',
      isReserved: true,
      isActive: true,
      productCount: 0
    });
  });

  it('crea, renombra, activa y elimina una categoría vacía', async () => {
    const { service } = build();

    const created = await service.create({ name: '  Gaming   Pro  ' });
    expect(created.name).toBe('Gaming Pro');
    expect(created.isActive).toBe(true);
    expect(created.productCount).toBe(0);

    const renamed = await service.update(created.id, {
      name: 'Gaming Premium',
      expectedVersion: created.version
    });
    expect(renamed.name).toBe('Gaming Premium');
    expect(renamed.version).toBe(1);

    const deactivated = await service.update(created.id, {
      isActive: false,
      expectedVersion: renamed.version
    });
    expect(deactivated.isActive).toBe(false);

    const reactivated = await service.update(created.id, {
      isActive: true,
      expectedVersion: deactivated.version
    });
    expect(reactivated.isActive).toBe(true);

    await service.remove(created.id, reactivated.version);
    await expect(service.getById(created.id)).rejects.toMatchObject({
      statusCode: 404
    });
  });

  it('rechaza nombres duplicados sin distinguir mayúsculas ni acentos', async () => {
    const { service } = build();

    await service.create({ name: 'Accesorios' });

    await expect(service.create({ name: 'accesorios' })).rejects.toMatchObject({
      statusCode: 409
    });
    await expect(service.create({ name: 'ACCESÓRIOS' })).rejects.toMatchObject({
      statusCode: 409
    });
  });

  it('protege la categoría reservada frente a renombrar, desactivar y eliminar', async () => {
    const { service } = build();

    await expect(
      service.update('uncategorized', {
        name: 'Otra cosa',
        expectedVersion: 0
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    await expect(
      service.update('uncategorized', {
        isActive: false,
        expectedVersion: 0
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    await expect(service.remove('uncategorized', 0)).rejects.toMatchObject({
      statusCode: 409
    });

    await expect(
      service.create({ name: 'sin categoria' })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('reasigna sin modificar ningún dato del producto', async () => {
    const { service, products, categories } = build();
    const before = await products.getById('lap-001', {
      scope: 'admin',
      includeDeleted: true
    });
    const category = await service.create({ name: 'Portátiles pro' });

    const assignment = await service.assignProduct('lap-001', category.id);
    const after = await products.getById('lap-001', {
      scope: 'admin',
      includeDeleted: true
    });

    expect(assignment).toMatchObject({
      productId: 'lap-001',
      categoryId: category.id,
      categoryName: 'Portátiles pro'
    });
    expect(after).toEqual(before);
    expect((await categories.getCategory(category.id))?.productCount).toBe(1);
  });

  it('mueve un producto entre categorías y actualiza ambos contadores', async () => {
    const { service, categories } = build();
    const origin = await service.create({ name: 'Origen' });
    const destination = await service.create({ name: 'Destino' });

    await service.assignProduct('lap-002', origin.id);
    await service.assignProduct('lap-002', destination.id);

    expect((await categories.getCategory(origin.id))?.productCount).toBe(0);
    expect((await categories.getCategory(destination.id))?.productCount).toBe(1);
    expect(
      (await categories.getAssociationByProduct('lap-002'))?.categoryId
    ).toBe(destination.id);
  });

  it('es idempotente al asignar el mismo destino', async () => {
    const { service, categories } = build();
    const category = await service.create({ name: 'Idempotente' });

    await service.assignProduct('lap-006', category.id);
    await service.assignProduct('lap-006', category.id);

    expect((await categories.getCategory(category.id))?.productCount).toBe(1);
  });

  it('rechaza asignar a una categoría desactivada', async () => {
    const { service, categories } = build();
    const category = await service.create({ name: 'Inactiva' });
    categories.setActive(category.id, false);

    const error = await service
      .assignProduct('lap-008', category.id)
      .catch((caught: unknown) => caught);

    const appError = expectAppError(error, 409);
    expect(appError.details).toMatchObject({ reason: 'CATEGORY_INACTIVE' });
  });

  it('no elimina una categoría con productos ni toca el producto', async () => {
    const { service, products } = build();
    const category = await service.create({ name: 'Con productos' });
    await service.assignProduct('mon-004', category.id);
    const current = await service.getById(category.id);

    await expect(service.remove(category.id, current.version)).rejects.toMatchObject(
      { statusCode: 409 }
    );

    expect(
      await products.getById('mon-004', { scope: 'admin', includeDeleted: true })
    ).not.toBeNull();
    expect(
      (await service.listProducts(category.id, { limit: 20 })).count
    ).toBe(1);
  });

  it('detecta versiones obsoletas con concurrencia optimista', async () => {
    const { service } = build();
    const category = await service.create({ name: 'Versión' });

    await service.update(category.id, {
      name: 'Versión 2',
      expectedVersion: category.version
    });

    await expect(
      service.update(category.id, {
        name: 'Versión 3',
        expectedVersion: category.version
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('mantiene el estado atómico ante un conflicto de reasignación', async () => {
    const { service, categories } = build();
    const category = await service.create({ name: 'Atómica' });
    categories.failNextMove = true;

    await expect(
      service.assignProduct('lap-001', category.id)
    ).rejects.toMatchObject({ statusCode: 409 });

    expect((await categories.getCategory(category.id))?.productCount).toBe(0);
    expect(await categories.getAssociationByProduct('lap-001')).toBeNull();
  });

  it('pagina categorías con cursor de DynamoDB sin duplicados ni omisiones', async () => {
    const { service } = build();
    await service.create({ name: 'Uno' });
    await service.create({ name: 'Dos' });
    await service.create({ name: 'Tres' });

    const first = await service.list({ limit: 2 });
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toBeDefined();

    const ids = first.items.map((item) => item.id);
    let cursor: string | undefined = first.nextCursor;

    while (cursor !== undefined) {
      const page = await service.list({ limit: 2, cursor });
      ids.push(...page.items.map((item) => item.id));
      cursor = page.nextCursor;
    }

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(4);
  });

  it('pagina los productos de una categoría con el cursor de asociaciones', async () => {
    const { service } = build();
    const category = await service.create({ name: 'Paginada' });
    await service.assignProduct('lap-001', category.id);
    await service.assignProduct('lap-002', category.id);
    await service.assignProduct('lap-006', category.id);

    const first = await service.listProducts(category.id, { limit: 2 });
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toBeDefined();

    const second = await service.listProducts(category.id, {
      limit: 2,
      cursor: first.nextCursor!
    });
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeUndefined();

    const ids = [...first.items, ...second.items].map((item) => item.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('resuelve asignaciones y usa «Sin categoría» como fallback', async () => {
    const { service } = build();
    const category = await service.create({ name: 'Asignada' });
    await service.assignProduct('lap-001', category.id);

    const assignments = await service.getAssignments([
      'lap-001',
      'lap-002',
      'lap-002'
    ]);

    expect(assignments.items).toHaveLength(3);
    expect(assignments.items[0]).toMatchObject({
      productId: 'lap-001',
      categoryId: category.id
    });
    expect(assignments.items[1]).toMatchObject({
      productId: 'lap-002',
      categoryId: 'uncategorized',
      categoryName: 'Sin categoría'
    });
  });

  it('crea las categorías por tipo técnico de forma idempotente', async () => {
    const { service } = build();

    const first = await service.seedTechnicalCategories();
    expect(first.created).toHaveLength(4);
    expect([...first.categories.keys()].sort()).toEqual([
      'component',
      'laptop',
      'monitor',
      'peripheral'
    ]);

    const second = await service.seedTechnicalCategories();
    expect(second.created).toHaveLength(0);

    for (const [technical, id] of first.categories) {
      expect(second.categories.get(technical)).toBe(id);
    }
  });

  it('reconcilia contadores y elimina asociaciones huérfanas', async () => {
    const { service, categories } = build();
    const category = await service.create({ name: 'Reconciliar' });
    categories.seedAssociation(category.id, 'lap-99999999-9999-4999-8999-999999999999');

    const result = await service.reconcile();

    expect(result.removedOrphans).toBeGreaterThanOrEqual(1);
    expect((await categories.getCategory(category.id))?.productCount).toBe(0);
  });
});
