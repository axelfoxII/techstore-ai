import {
  ComponentFixture,
  fakeAsync,
  flushMicrotasks,
  TestBed,
  tick
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminProductListComponent } from './admin-product-list.component';
import { AdminCategoriesService } from '../../../core/services/admin-categories.service';
import { AdminProductsService } from '../../../core/services/admin-products.service';
import type {
  AdminCategory,
  AdminCategoryListResponse,
  AdminProduct,
  AdminProductQuery,
  CatalogAssignmentsResponse,
  CatalogProductAssignment,
  ProductListResponse,
  ProductPurgeResult
} from '../../../core/models/admin.model';

const PRODUCT: AdminProduct = {
  id: 'lap-001',
  name: 'TechBook Air 14',
  brand: 'NovaTech',
  category: 'laptop',
  price: 649,
  currency: 'USD',
  stock: 12,
  description: 'Portátil ligero de 14 pulgadas para estudio y oficina.',
  keywords: ['laptop', 'portatil', 'estudio'],
  specs: { cpu: 'Ryzen 5', ramGb: 8 },
  inStock: true,
  isDeleted: false,
  version: 0
};

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

class FakeProducts {
  readonly calls: AdminProductQuery[] = [];
  readonly reactivateCalls: Array<{ id: string; version: number }> = [];
  readonly purgeCalls: Array<{
    id: string;
    version: number;
    confirmation: string;
  }> = [];
  purgeFailureOnce = false;
  fresh: AdminProduct = PRODUCT;
  handler: (query: AdminProductQuery) => Promise<ProductListResponse> = async () => ({
    items: [PRODUCT],
    count: 1
  });

  list(query: AdminProductQuery): Promise<ProductListResponse> {
    this.calls.push(query);
    return this.handler(query);
  }

  async getById(id: string): Promise<AdminProduct> {
    return { ...this.fresh, id };
  }

  async reactivate(id: string, version: number): Promise<AdminProduct> {
    this.reactivateCalls.push({ id, version });
    return { ...PRODUCT, id, isDeleted: false, version: version + 1 };
  }

  async permanentDelete(
    id: string,
    version: number,
    confirmation: string
  ): Promise<ProductPurgeResult> {
    this.purgeCalls.push({ id, version, confirmation });

    if (this.purgeFailureOnce) {
      this.purgeFailureOnce = false;
      throw new Error('fallo de purga simulado');
    }

    return {
      productId: id,
      purged: true,
      state: 'completed',
      files: []
    };
  }
}

class FakeCategories {
  readonly categories: AdminCategory[] = [
    {
      id: 'cat-00000000-0000-4000-8000-000000000001',
      name: 'Portátiles',
      isActive: true,
      isReserved: false,
      productCount: 0,
      version: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'uncategorized',
      name: 'Sin categoría',
      isActive: true,
      isReserved: true,
      productCount: 0,
      version: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ];

  readonly assignCalls: Array<{ categoryId: string; productId: string }> = [];
  assignmentsFail = false;
  assignmentHandler: (
    productIds: string[]
  ) => Promise<CatalogAssignmentsResponse> = async (productIds) => ({
    items: productIds.map((productId) => ({
      productId,
      categoryId: 'uncategorized',
      categoryName: 'Sin categoría',
      isActive: true
    }))
  });

  async list(): Promise<AdminCategoryListResponse> {
    return { items: this.categories };
  }

  assignments(productIds: string[]): Promise<CatalogAssignmentsResponse> {
    if (this.assignmentsFail) {
      return Promise.reject(new Error('fallo de asignaciones simulado'));
    }

    return this.assignmentHandler(productIds);
  }

  async assign(
    categoryId: string,
    productId: string
  ): Promise<CatalogProductAssignment> {
    this.assignCalls.push({ categoryId, productId });
    const category = this.categories.find((item) => item.id === categoryId)!;

    return {
      productId,
      categoryId,
      categoryName: category.name,
      isActive: category.isActive
    };
  }
}

describe('AdminProductListComponent', () => {
  let fake: FakeProducts;
  let categories: FakeCategories;

  beforeEach(async () => {
    fake = new FakeProducts();
    categories = new FakeCategories();

    await TestBed.configureTestingModule({
      imports: [AdminProductListComponent],
      providers: [
        provideRouter([]),
        { provide: AdminProductsService, useValue: fake },
        { provide: AdminCategoriesService, useValue: categories }
      ]
    }).compileComponents();
  });

  function create(): {
    fixture: ComponentFixture<AdminProductListComponent>;
    element: HTMLElement;
    component: AdminProductListComponent;
  } {
    const fixture = TestBed.createComponent(AdminProductListComponent);
    fixture.detectChanges();

    return {
      fixture,
      element: fixture.nativeElement as HTMLElement,
      component: fixture.componentInstance
    };
  }

  it('consulta al backend con búsqueda, categoría y paginación', fakeAsync(() => {
    fake.handler = async () => ({
      items: [PRODUCT],
      count: 1,
      nextCursor: 'cursor-1'
    });

    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.calls[0]).toEqual({
      q: '',
      category: undefined,
      includeDeleted: false,
      limit: 20
    });

    const loadMore = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Cargar más')
    );
    loadMore!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.calls[1]).toEqual({
      q: '',
      category: undefined,
      includeDeleted: false,
      limit: 20,
      cursor: 'cursor-1'
    });
  }));

  it('aplica debounce a la búsqueda y reinicia el cursor', fakeAsync(() => {
    fake.handler = async () => ({
      items: [PRODUCT],
      count: 1,
      nextCursor: 'cursor-1'
    });

    const { component } = create();
    flushMicrotasks();
    expect(fake.calls.length).toBe(1);

    (component as unknown as { onSearchChange: (value: string) => void })
      .onSearchChange('nova');
    tick(299);
    expect(fake.calls.length).toBe(1);

    tick(1);
    flushMicrotasks();

    expect(fake.calls.length).toBe(2);
    expect(fake.calls[1]).toEqual({
      q: 'nova',
      category: undefined,
      includeDeleted: false,
      limit: 20
    });
    expect(fake.calls[1]?.cursor).toBeUndefined();
  }));

  it('ignora respuestas antiguas que llegan después de una búsqueda nueva', fakeAsync(() => {
    const initial = deferred<ProductListResponse>();
    const stale = deferred<ProductListResponse>();
    const latest = deferred<ProductListResponse>();
    let call = 0;

    fake.handler = () => {
      call += 1;

      if (call === 1) {
        return initial.promise;
      }

      return call === 2 ? stale.promise : latest.promise;
    };

    const { component } = create();
    initial.resolve({ items: [PRODUCT], count: 1 });
    flushMicrotasks();

    const internals = component as unknown as {
      onSearchChange: (value: string) => void;
      items: () => AdminProduct[];
    };

    internals.onSearchChange('viejo');
    tick(300);
    internals.onSearchChange('nuevo');
    tick(300);

    latest.resolve({
      items: [{ ...PRODUCT, id: 'lap-999', name: 'Resultado nuevo' }],
      count: 1
    });
    flushMicrotasks();

    stale.resolve({
      items: [{ ...PRODUCT, id: 'lap-111', name: 'Resultado viejo' }],
      count: 1
    });
    flushMicrotasks();

    expect(internals.items().map((item) => item.id)).toEqual(['lap-999']);
  }));

  it('muestra un mensaje vacío cuando no hay coincidencias', fakeAsync(() => {
    fake.handler = async () => ({ items: [], count: 0 });

    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('No hay productos que coincidan');
  }));

  it('expone el error de red y permite reintentar', fakeAsync(() => {
    fake.handler = async () => {
      throw new Error('Backend no disponible');
    };

    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('Backend no disponible');

    fake.handler = async () => ({ items: [PRODUCT], count: 1 });
    const retry = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Reintentar')
    );
    retry!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('TechBook Air 14');
    expect(element.textContent).not.toContain('Backend no disponible');
  }));

  it('reactiva un producto inactivo y recarga el listado', fakeAsync(() => {
    const deleted: AdminProduct = {
      ...PRODUCT,
      isDeleted: true,
      deletedAt: '2026-12-06T00:00:00.000Z',
      deletedBy: 'usr-admin',
      version: 2
    };
    fake.handler = async () => ({ items: [deleted], count: 1 });

    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    const reactivate = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Reactivar')
    );
    expect(reactivate).toBeDefined();

    reactivate!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.reactivateCalls).toEqual([{ id: 'lap-001', version: 2 }]);
    expect(fake.calls.length).toBe(2);
  }));

  it('exige el identificador exacto antes de la eliminación definitiva', fakeAsync(() => {
    const deleted: AdminProduct = {
      ...PRODUCT,
      isDeleted: true,
      version: 2
    };
    fake.handler = async () => ({ items: [deleted], count: 1 });

    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    const open = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Eliminar definitivamente')
    );
    open!.click();
    fixture.detectChanges();

    const input = element.querySelector<HTMLInputElement>(
      '#purge-confirmation'
    );
    expect(input).not.toBeNull();

    input!.value = 'otro';
    input!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const findConfirm = () =>
      Array.from(element.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Confirmar eliminación definitiva')
      ) as HTMLButtonElement | undefined;

    expect(findConfirm()?.disabled).toBe(true);

    input!.value = 'lap-001';
    input!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(findConfirm()?.disabled).toBe(false);
    findConfirm()!.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.purgeCalls).toEqual([
      { id: 'lap-001', version: 2, confirmation: 'lap-001' }
    ]);
    expect(fake.calls.length).toBe(2);
  }));

  it('refresca la versión tras un fallo para permitir reintentar la purga', fakeAsync(() => {
    const deleted: AdminProduct = {
      ...PRODUCT,
      isDeleted: true,
      version: 2
    };
    fake.handler = async () => ({ items: [deleted], count: 1 });
    fake.fresh = { ...deleted, purgeState: 'failed', version: 3 };
    fake.purgeFailureOnce = true;

    const fixture = TestBed.createComponent(AdminProductListComponent);
    fixture.detectChanges();
    flushMicrotasks();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    const open = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Eliminar definitivamente')
    );
    open!.click();
    fixture.detectChanges();

    const input = element.querySelector<HTMLInputElement>(
      '#purge-confirmation'
    )!;
    input.value = 'lap-001';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const findConfirm = () =>
      Array.from(element.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('Confirmar eliminación definitiva')
      ) as HTMLButtonElement;

    findConfirm().click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('fallo de purga simulado');
    expect(element.textContent).toContain('v3');

    // El reintento usa la versión refrescada, no la obsoleta v2.
    findConfirm().click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.purgeCalls).toEqual([
      { id: 'lap-001', version: 2, confirmation: 'lap-001' },
      { id: 'lap-001', version: 3, confirmation: 'lap-001' }
    ]);
  }));

  it('muestra la categoría comercial y permite reasignarla sin editar el producto', fakeAsync(() => {
    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('Sin categoría');

    const select = element.querySelector<HTMLSelectElement>('li select');
    expect(select).not.toBeNull();
    expect(select!.value).toBe('uncategorized');

    const destinationId = categories.categories[0]!.id;
    select!.value = destinationId;
    select!.dispatchEvent(new Event('change'));
    flushMicrotasks();
    fixture.detectChanges();

    expect(categories.assignCalls).toEqual([
      { categoryId: destinationId, productId: 'lap-001' }
    ]);
    expect(select!.value).toBe(destinationId);
    expect(fake.calls.length).toBe(1);
  }));

  it('mantiene el catálogo operativo si falla la consulta de asignaciones', fakeAsync(() => {
    categories.assignmentsFail = true;

    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('TechBook Air 14');
    expect(element.textContent).toContain('Categoría comercial');
    expect(element.textContent).not.toContain('fallo de asignaciones simulado');
  }));
});
