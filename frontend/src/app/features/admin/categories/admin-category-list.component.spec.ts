import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { AdminCategoryListComponent } from './admin-category-list.component';
import { AdminCategoriesService } from '../../../core/services/admin-categories.service';
import type {
  AdminCategory,
  AdminCategoryListResponse,
  AdminCategoryProductListResponse,
  CatalogProductAssignment
} from '../../../core/models/admin.model';

const CREATED_AT = '2026-01-01T00:00:00.000Z';

function category(
  overrides: Partial<AdminCategory> & Pick<AdminCategory, 'id' | 'name'>
): AdminCategory {
  return {
    isActive: true,
    isReserved: false,
    productCount: 0,
    version: 0,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides
  };
}

class FakeCategories {
  categories: AdminCategory[] = [
    category({ id: 'uncategorized', name: 'Sin categoría', isReserved: true }),
    category({ id: 'cat-0001', name: 'Portátiles', productCount: 1 })
  ];
  products: AdminCategoryProductListResponse = {
    items: [
      {
        id: 'lap-001',
        name: 'TechBook Air 14',
        brand: 'NovaTech',
        category: 'laptop',
        price: 649,
        currency: 'USD',
        stock: 12,
        description: 'Portátil ligero.',
        keywords: ['laptop'],
        specs: {},
        inStock: true,
        isDeleted: false,
        version: 0
      }
    ],
    count: 1
  };
  readonly created: string[] = [];
  readonly removed: Array<{ id: string; version: number }> = [];
  readonly assignments: Array<{ categoryId: string; productId: string }> = [];

  async list(): Promise<AdminCategoryListResponse> {
    return { items: this.categories };
  }

  async create(input: { name: string }): Promise<AdminCategory> {
    this.created.push(input.name);
    const created = category({
      id: `cat-${this.created.length + 1}`,
      name: input.name
    });
    this.categories = [this.categories[0]!, created, ...this.categories.slice(1)];
    return created;
  }

  async update(): Promise<AdminCategory> {
    return this.categories[1]!;
  }

  async remove(id: string, version: number): Promise<void> {
    this.removed.push({ id, version });
    this.categories = this.categories.filter((item) => item.id !== id);
  }

  async listProducts(): Promise<AdminCategoryProductListResponse> {
    return this.products;
  }

  async assign(
    categoryId: string,
    productId: string
  ): Promise<CatalogProductAssignment> {
    this.assignments.push({ categoryId, productId });
    return {
      productId,
      categoryId,
      categoryName: 'Sin categoría',
      isActive: true
    };
  }
}

describe('AdminCategoryListComponent', () => {
  let fake: FakeCategories;

  beforeEach(async () => {
    fake = new FakeCategories();

    await TestBed.configureTestingModule({
      imports: [AdminCategoryListComponent],
      providers: [{ provide: AdminCategoriesService, useValue: fake }]
    }).compileComponents();
  });

  function create() {
    const fixture = TestBed.createComponent(AdminCategoryListComponent);
    fixture.detectChanges();
    return {
      fixture,
      element: fixture.nativeElement as HTMLElement,
      component: fixture.componentInstance
    };
  }

  it('muestra la categoría reservada sin acciones de edición ni borrado', fakeAsync(() => {
    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    expect(element.textContent).toContain('Sin categoría');
    expect(element.textContent).toContain('Reservada');

    // La primera fila es la reservada: no ofrece renombrar, desactivar ni eliminar.
    const firstRow = element.querySelector('li')!;
    expect(firstRow.textContent).not.toContain('Renombrar');
    expect(firstRow.textContent).not.toContain('Desactivar');
    expect(firstRow.textContent).not.toContain('Eliminar');
  }));

  it('crea una categoría y recarga el listado', fakeAsync(() => {
    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    const input = element.querySelector<HTMLInputElement>('#new-category')!;
    input.value = 'Accesorios';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submit = element.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    )!;
    submit.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.created).toEqual(['Accesorios']);
    expect(element.textContent).toContain('Accesorios');
  }));

  it('deshabilita eliminar cuando la categoría tiene productos', fakeAsync(() => {
    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    const rows = Array.from(element.querySelectorAll('li'));
    const withProducts = rows.find((row) =>
      row.textContent?.includes('Portátiles')
    )!;
    const remove = Array.from(
      withProducts.querySelectorAll<HTMLButtonElement>('button')
    ).find((button) => button.textContent?.includes('Eliminar'))!;

    expect(remove.disabled).toBe(true);
  }));

  it('mueve un producto a «Sin categoría» sin borrarlo', fakeAsync(() => {
    const { fixture, element } = create();
    flushMicrotasks();
    fixture.detectChanges();

    const rows = Array.from(element.querySelectorAll('li'));
    const withProducts = rows.find((row) =>
      row.textContent?.includes('Portátiles')
    )!;

    const toggle = Array.from(
      withProducts.querySelectorAll<HTMLButtonElement>('button')
    ).find((button) => button.textContent?.includes('Ver productos'))!;
    toggle.click();
    flushMicrotasks();
    fixture.detectChanges();

    const move = Array.from(
      element.querySelectorAll<HTMLButtonElement>('button')
    ).find((button) => button.textContent?.includes('Mover a «Sin categoría»'))!;
    move.click();
    flushMicrotasks();
    fixture.detectChanges();

    expect(fake.assignments).toEqual([
      { categoryId: 'uncategorized', productId: 'lap-001' }
    ]);
    expect(fake.removed).toEqual([]);
  }));
});
