import { ComponentFixture, TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter, Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { AdminProductFormComponent } from './admin-product-form.component';
import { AdminProductsService } from '../../../core/services/admin-products.service';
import { AdminProductImagesService } from '../../../core/services/admin-product-images.service';
import { AdminCategoriesService } from '../../../core/services/admin-categories.service';
import {
  PRODUCT_DRAFT_KEY_PREFIX,
  ProductDraftStore,
  type ProductDraftForm
} from '../../../core/utils/product-draft';
import type {
  AdminCategory,
  AdminCategoryListResponse,
  AdminProduct,
  AdminProductUpdateInput,
  CatalogAssignmentsResponse,
  CatalogProductAssignment,
  GalleryResponse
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
  specs: {
    cpu: 'Ryzen 5 7530U',
    ramGb: 8,
    storageGb: 256,
    storageType: 'SSD',
    screenInches: 14,
    resolution: '1920x1200',
    gpu: 'Radeon Graphics',
    os: 'Windows 11',
    weightKg: 1.35
  },
  inStock: true,
  isDeleted: false,
  version: 2
};

const WARRANTY_PRODUCT: AdminProduct = {
  ...PRODUCT,
  warranty: { duration: 2, unit: 'years' }
};

const COMPONENT_PRODUCT: AdminProduct = {
  ...PRODUCT,
  id: 'com-001',
  name: 'NovaRAM 16GB DDR5',
  category: 'component',
  specs: {
    kind: 'ram',
    capacityGb: 16,
    interface: 'DDR5',
    formFactor: 'SO-DIMM',
    speedMhz: 5600
  }
};

const DRAFT_FORM: ProductDraftForm = {
  id: 'lap-001',
  category: 'laptop',
  name: 'Nombre del borrador',
  brand: 'MarcaBorrador',
  price: 500,
  stock: 2,
  description: 'Descripción del borrador con longitud suficiente.',
  keywords: 'borrador, laptop, prueba',
  imageUrl: '',
  specs: JSON.stringify(PRODUCT.specs)
};

class FakeProducts {
  readonly updates: { id: string; input: AdminProductUpdateInput }[] = [];
  readonly creates: unknown[] = [];

  async getById(): Promise<AdminProduct> {
    return structuredClone(PRODUCT);
  }

  async create(input: unknown): Promise<AdminProduct> {
    this.creates.push(input);
    return structuredClone({ ...PRODUCT, id: 'lap-902', version: 0 });
  }

  async update(id: string, input: AdminProductUpdateInput): Promise<AdminProduct> {
    this.updates.push({ id, input });
    const { expectedVersion, imageUrl, warranty, ...rest } = input;
    void expectedVersion;

    return structuredClone({
      ...PRODUCT,
      ...rest,
      ...(imageUrl ? { imageUrl } : {}),
      ...(warranty && warranty !== null ? { warranty } : {}),
      version: PRODUCT.version + 1
    });
  }

  async list(): Promise<{ items: AdminProduct[]; count: number }> {
    return { items: [], count: 0 };
  }

  async remove(): Promise<AdminProduct> {
    return structuredClone(PRODUCT);
  }
}

class FakeCategories {
  readonly assigned: Array<{ categoryId: string; productId: string }> = [];
  readonly categories: AdminCategory[] = [
    {
      id: 'uncategorized',
      name: 'Sin categoría',
      isActive: true,
      isReserved: true,
      productCount: 0,
      version: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'cat-laptops',
      name: 'Laptops',
      isActive: true,
      isReserved: false,
      productCount: 10,
      version: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    {
      id: 'cat-perifericos',
      name: 'Periféricos',
      isActive: true,
      isReserved: false,
      productCount: 6,
      version: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ];

  async list(): Promise<AdminCategoryListResponse> {
    return { items: this.categories };
  }

  async assignments(productIds: string[]): Promise<CatalogAssignmentsResponse> {
    return {
      items: productIds.map((productId) => ({
        productId,
        categoryId: 'cat-laptops',
        categoryName: 'Laptops',
        isActive: true
      }))
    };
  }

  async assign(
    categoryId: string,
    productId: string
  ): Promise<CatalogProductAssignment> {
    this.assigned.push({ categoryId, productId });

    return {
      productId,
      categoryId,
      categoryName:
        this.categories.find((category) => category.id === categoryId)?.name ??
        'Sin categoría',
      isActive: true
    };
  }
}

class FakeGallery {
  async list(): Promise<GalleryResponse> {
    return { productId: PRODUCT.id, count: 0, images: [] };
  }

  async upload(): Promise<never> {
    throw new Error('no usado en esta prueba');
  }

  async setPrimary(): Promise<never> {
    throw new Error('no usado en esta prueba');
  }

  async remove(): Promise<never> {
    throw new Error('no usado en esta prueba');
  }

  async replace(): Promise<never> {
    throw new Error('no usado en esta prueba');
  }
}

interface FormInternals {
  form: {
    patchValue: (value: Record<string, unknown>) => void;
    getRawValue: () => Record<string, unknown>;
  };
  specsGroup: {
    get: (
      key: string
    ) => { value: unknown; setValue: (value: unknown) => void } | null;
  };
  activeSpecFields: () => readonly { key: string }[];
  submit: () => Promise<void>;
  onCategoryChanged: () => void;
  onWarrantyChanged: () => void;
  onImagesSelected: (event: Event, input: HTMLInputElement) => void;
  selectedImages: () => { file: File; previewUrl: string }[];
  imageError: () => string | null;
  primaryIndex: () => number | null;
  draftConflict: () => unknown;
  applyDraft: (draft: unknown) => void;
  success: () => string | null;
  submitting: () => boolean;
}

function routeStub(mode: 'create' | 'edit', id?: string): ActivatedRoute {
  return {
    snapshot: {
      data: { mode },
      paramMap: convertToParamMap(id === undefined ? {} : { id })
    }
  } as unknown as ActivatedRoute;
}

describe('AdminProductFormComponent', () => {
  let products: FakeProducts;
  let categories: FakeCategories;
  let router: Router;

  function setup(mode: 'create' | 'edit', id?: string) {
    return TestBed.configureTestingModule({
      imports: [AdminProductFormComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: routeStub(mode, id) },
        { provide: AdminProductsService, useValue: products },
        { provide: AdminProductImagesService, useValue: new FakeGallery() },
        { provide: AdminCategoriesService, useValue: categories }
      ]
    }).compileComponents();
  }

  beforeEach(() => {
    localStorage.clear();
    products = new FakeProducts();
    categories = new FakeCategories();
  });

  afterEach(() => {
    localStorage.clear();
  });

  function createFixture(): {
    fixture: ComponentFixture<AdminProductFormComponent>;
    component: AdminProductFormComponent;
    element: HTMLElement;
  } {
    const fixture = TestBed.createComponent(AdminProductFormComponent);
    fixture.detectChanges();

    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    spyOn(router, 'navigate').and.resolveTo(true);

    return {
      fixture,
      component: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement
    };
  }

  async function createEditFixture(): Promise<{
    fixture: ComponentFixture<AdminProductFormComponent>;
    component: AdminProductFormComponent;
    element: HTMLElement;
  }> {
    const created = createFixture();
    await created.fixture.whenStable();
    created.fixture.detectChanges();

    return created;
  }

  function fillCreateForm(internals: FormInternals): void {
    internals.form.patchValue({
      category: 'laptop',
      name: 'Portátil con garantía',
      brand: 'MarcaPrueba',
      price: 799,
      stock: 3,
      description: 'Descripción válida de más de veinte caracteres.',
      keywords: 'laptop, prueba, garantia',
      imageUrl: '',
      specs: PRODUCT.specs
    });
  }

  function fillComponentForm(
    internals: FormInternals,
    specs: Record<string, unknown>
  ): void {
    internals.form.patchValue({
      category: 'component',
      name: 'NovaRAM 16GB DDR5',
      brand: 'NovaTech',
      price: 69,
      stock: 25,
      description: 'Componente creado por la prueba focalizada.',
      keywords: 'ram, componente, ddr5',
      imageUrl: ''
    });
    internals.onCategoryChanged();
    internals.form.patchValue({ specs });
  }

  it('recupera el borrador de alta tras recargar la página', async () => {
    new ProductDraftStore().save('create', {
      ...DRAFT_FORM,
      id: 'lap-902',
      name: 'Borrador de alta recuperado'
    });

    await setup('create');
    const { element } = createFixture();

    const name = element.querySelector<HTMLInputElement>('#p-name');
    expect(name?.value).toBe('Borrador de alta recuperado');
    expect(element.textContent).toContain('Borrador recuperado');
  });

  it('no aplica en silencio un borrador de una versión anterior del servidor', async () => {
    new ProductDraftStore().save(
      'edit',
      { ...DRAFT_FORM, name: 'Edición antigua sin guardar' },
      { productId: PRODUCT.id, baseVersion: 1 }
    );

    await setup('edit', PRODUCT.id);
    const { fixture, component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;

    expect(element.querySelector<HTMLInputElement>('#p-name')?.value).toBe(
      PRODUCT.name
    );
    expect(internals.draftConflict()).not.toBeNull();
    expect(element.textContent).toContain('versión');

    internals.applyDraft(internals.draftConflict());
    fixture.detectChanges();

    expect(element.querySelector<HTMLInputElement>('#p-name')?.value).toBe(
      'Edición antigua sin guardar'
    );
  });

  it('aplica automáticamente el borrador cuando coincide con la versión del servidor', async () => {
    new ProductDraftStore().save(
      'edit',
      { ...DRAFT_FORM, name: 'Edición vigente' },
      { productId: PRODUCT.id, baseVersion: PRODUCT.version }
    );

    await setup('edit', PRODUCT.id);
    const { element } = await createEditFixture();

    expect(element.querySelector<HTMLInputElement>('#p-name')?.value).toBe(
      'Edición vigente'
    );
    expect(element.textContent).toContain('Borrador recuperado');
  });

  it('rechaza archivos con formato no permitido o de más de 5 MB', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    spyOn(URL, 'createObjectURL').and.returnValue('blob:preview');
    const picker = document.createElement('input');
    picker.type = 'file';

    const invalidType = new File(['texto'], 'nota.txt', { type: 'text/plain' });
    Object.defineProperty(picker, 'files', {
      value: [invalidType],
      configurable: true
    });
    internals.onImagesSelected(new Event('change'), picker);

    expect(internals.selectedImages().length).toBe(0);
    expect(internals.imageError()).toContain('formato');

    const tooLarge = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      'grande.png',
      { type: 'image/png' }
    );
    Object.defineProperty(picker, 'files', {
      value: [tooLarge],
      configurable: true
    });
    internals.onImagesSelected(new Event('change'), picker);

    expect(internals.selectedImages().length).toBe(0);
    expect(internals.imageError()).toContain('5 MB');
  });

  it('previsualiza como máximo 8 imágenes y permite elegir la principal', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    const created: string[] = [];
    spyOn(URL, 'createObjectURL').and.callFake(() => {
      const url = `blob:preview-${created.length}`;
      created.push(url);
      return url;
    });
    spyOn(URL, 'revokeObjectURL').and.callFake(() => undefined);

    const picker = document.createElement('input');
    picker.type = 'file';
    const files = Array.from({ length: 9 }, (_, index) =>
      new File(['imagen'], `foto-${index}.png`, { type: 'image/png' })
    );
    Object.defineProperty(picker, 'files', { value: files, configurable: true });

    internals.onImagesSelected(new Event('change'), picker);

    expect(internals.selectedImages().length).toBe(8);
    expect(internals.imageError()).toContain('8 imágenes');
    expect(internals.primaryIndex()).toBe(0);
    expect(internals.selectedImages()[0]?.previewUrl).toBe('blob:preview-0');
  });

  it('limpia el borrador después de crear el producto correctamente', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    new ProductDraftStore().save('create', { ...DRAFT_FORM, id: 'lap-902' });

    internals.form.patchValue({
      id: 'lap-902',
      category: 'laptop',
      name: 'Portátil de prueba nuevo',
      brand: 'MarcaPrueba',
      price: 799,
      stock: 3,
      description: 'Descripción válida de más de veinte caracteres.',
      keywords: 'laptop, prueba, nueva',
      imageUrl: '',
      specs: PRODUCT.specs
    });

    await internals.submit();

    expect(products.creates.length).toBe(1);
    expect(localStorage.getItem(`${PRODUCT_DRAFT_KEY_PREFIX}:create`)).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/admin/products', 'lap-902', 'images']);
  });

  it('crea las especificaciones como campos estructurados, sin textarea JSON', async () => {
    await setup('create');
    const { element } = createFixture();

    expect(element.querySelector('#p-specs')).toBeNull();

    const osSelect = element.querySelector<HTMLSelectElement>('#spec-os');
    expect(osSelect).not.toBeNull();
    const options = Array.from(osSelect?.options ?? []).map(
      (option) => option.value
    );

    expect(options).toContain('macOS');
    expect(options).toContain('Windows 10');
    expect(options).toContain('Windows 11');
    expect(element.querySelector('#spec-ramGb')).not.toBeNull();
    expect(element.querySelector('#spec-resolution')).not.toBeNull();
  });

  it('reconstruye los campos de especificaciones al cambiar de categoría', async () => {
    await setup('create');
    const { fixture, component, element } = createFixture();
    const internals = component as unknown as FormInternals;

    internals.form.patchValue({ category: 'monitor' });
    internals.onCategoryChanged();
    fixture.detectChanges();

    expect(internals.activeSpecFields().map((field) => field.key)).toContain(
      'refreshHz'
    );
    expect(element.querySelector('#spec-os')).toBeNull();
    expect(element.querySelector('#spec-refreshHz')).not.toBeNull();
    expect(element.querySelector('#spec-ports')).not.toBeNull();
  });

  it('carga y guarda las especificaciones al editar un producto', async () => {
    await setup('edit', PRODUCT.id);
    const { fixture, component } = await createEditFixture();
    const internals = component as unknown as FormInternals;

    expect(internals.specsGroup.get('ramGb')?.value).toBe(8);
    expect(internals.specsGroup.get('os')?.value).toBe('Windows 11');

    internals.specsGroup.get('ramGb')?.setValue(32);
    internals.specsGroup.get('os')?.setValue('macOS');
    fixture.detectChanges();

    await internals.submit();

    expect(products.updates.length).toBe(1);
    expect(products.updates[0]?.input.specs).toEqual(
      jasmine.objectContaining({
        cpu: PRODUCT.specs['cpu'],
        ramGb: 32,
        os: 'macOS'
      })
    );
    expect(Object.keys(products.updates[0]?.input ?? {})).not.toContain('images');
    expect(internals.success()).toContain('guardados');
  });

  it('no envía la edición si una especificación estructurada es inválida', async () => {
    await setup('edit', PRODUCT.id);
    const { component } = await createEditFixture();
    const internals = component as unknown as FormInternals;

    internals.specsGroup.get('resolution')?.setValue('FullHD');

    await internals.submit();

    expect(products.updates.length).toBe(0);
    expect(internals.submitting()).toBe(false);
  });

  it('bloquea envíos duplicados y muestra el resultado de guardar', async () => {
    await setup('edit', PRODUCT.id);
    const { fixture, component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;
    let resolveUpdate!: (product: AdminProduct) => void;

    spyOn(products, 'update').and.returnValue(
      new Promise<AdminProduct>((resolve) => {
        resolveUpdate = resolve;
      })
    );

    const first = internals.submit();
    const second = internals.submit();

    expect(products.update).toHaveBeenCalledTimes(1);
    expect(internals.submitting()).toBe(true);
    fixture.detectChanges();

    const button = element.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(button?.disabled).toBe(true);

    resolveUpdate(structuredClone({ ...PRODUCT, version: 3 }));
    await Promise.all([first, second]);
    fixture.detectChanges();

    expect(internals.submitting()).toBe(false);
    expect(internals.success()).toContain('guardados');
    expect(element.textContent).toContain('Cambios guardados correctamente');
  });

  it('muestra Garantía desmarcada y deshabilita duración y unidad por defecto', async () => {
    await setup('create');
    const { fixture, element } = createFixture();
    const checkbox = element.querySelector<HTMLInputElement>(
      '#p-warranty-enabled'
    );
    const duration = element.querySelector<HTMLInputElement>(
      '#p-warranty-duration'
    );
    const unit = element.querySelector<HTMLSelectElement>('#p-warranty-unit');

    expect(checkbox?.checked).toBe(false);
    expect(duration?.disabled).toBe(true);
    expect(unit?.disabled).toBe(true);

    checkbox!.click();
    fixture.detectChanges();

    expect(duration?.disabled).toBe(false);
    expect(unit?.disabled).toBe(false);
  });

  it('crea sin garantía cuando el checkbox permanece desmarcado', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    fillCreateForm(internals);
    await internals.submit();

    expect(products.creates.length).toBe(1);
    expect(
      'warranty' in (products.creates[0] as Record<string, unknown>)
    ).toBe(false);
  });

  it('impide guardar una garantía marcada sin duración', async () => {
    await setup('create');
    const { fixture, component, element } = createFixture();
    const internals = component as unknown as FormInternals;

    fillCreateForm(internals);
    element.querySelector<HTMLInputElement>('#p-warranty-enabled')!.click();
    fixture.detectChanges();
    await internals.submit();

    expect(products.creates.length).toBe(0);
  });

  it('crea con garantía de 12 meses cuando está marcada', async () => {
    await setup('create');
    const { fixture, component, element } = createFixture();
    const internals = component as unknown as FormInternals;

    fillCreateForm(internals);
    element.querySelector<HTMLInputElement>('#p-warranty-enabled')!.click();
    fixture.detectChanges();
    internals.form.patchValue({
      warrantyDuration: 12,
      warrantyUnit: 'months'
    });

    await internals.submit();

    expect(products.creates[0]).toEqual(
      jasmine.objectContaining({
        warranty: { duration: 12, unit: 'months' }
      })
    );
  });

  it('recupera la garantía al editar y la elimina al desmarcar', async () => {
    spyOn(products, 'getById').and.resolveTo(structuredClone(WARRANTY_PRODUCT));
    await setup('edit', PRODUCT.id);
    const { fixture, component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;
    const checkbox = element.querySelector<HTMLInputElement>(
      '#p-warranty-enabled'
    );

    expect(checkbox?.checked).toBe(true);
    expect(
      element.querySelector<HTMLInputElement>('#p-warranty-duration')?.value
    ).toBe('2');
    expect(
      element.querySelector<HTMLSelectElement>('#p-warranty-unit')?.value
    ).toBe('years');

    checkbox!.click();
    fixture.detectChanges();
    await internals.submit();

    expect(products.updates[0]?.input.warranty).toBeNull();
  });

  it('conserva la garantía al editar otros campos', async () => {
    spyOn(products, 'getById').and.resolveTo(structuredClone(WARRANTY_PRODUCT));
    await setup('edit', PRODUCT.id);
    const { component } = await createEditFixture();
    const internals = component as unknown as FormInternals;

    internals.form.patchValue({ name: 'Portátil con otro nombre' });
    await internals.submit();

    expect(products.updates[0]?.input.warranty).toEqual({
      duration: 2,
      unit: 'years'
    });
  });

  it('crea un Componente con campos opcionales vacíos', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    fillComponentForm(internals, {
      kind: 'ram',
      capacityGb: 16,
      interface: 'DDR5',
      formFactor: 'SO-DIMM'
    });
    await internals.submit();

    expect(products.creates.length).toBe(1);
    expect(
      (products.creates[0] as { specs: Record<string, unknown> }).specs
    ).toEqual({
      kind: 'ram',
      capacityGb: 16,
      interface: 'DDR5',
      formFactor: 'SO-DIMM'
    });
  });

  it('crea un Componente con todos los campos numéricos informados', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    fillComponentForm(internals, {
      kind: 'ssd',
      capacityGb: 512,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 5000,
      writeMbps: 4000,
      speedMhz: 5600
    });
    await internals.submit();

    expect(products.creates.length).toBe(1);
    expect(
      (products.creates[0] as { specs: Record<string, unknown> }).specs
    ).toEqual({
      kind: 'ssd',
      capacityGb: 512,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 5000,
      writeMbps: 4000,
      speedMhz: 5600
    });
  });

  it('mantiene obligatoria la capacidad del Componente', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    fillComponentForm(internals, {
      kind: 'ram',
      capacityGb: null,
      interface: 'DDR5',
      formFactor: 'SO-DIMM'
    });
    await internals.submit();

    expect(products.creates.length).toBe(0);
  });

  it('rechaza cero en readMbps de Componente', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    fillComponentForm(internals, {
      kind: 'ssd',
      capacityGb: 512,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 0
    });
    await internals.submit();

    expect(products.creates.length).toBe(0);
  });

  it('rechaza valores numéricos inválidos en las especificaciones de Componente', async () => {
    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    fillComponentForm(internals, {
      kind: 'ssd',
      capacityGb: 512,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 1.5,
      writeMbps: -1
    });
    await internals.submit();

    expect(products.creates.length).toBe(0);
  });

  it('acepta vaciar readMbps y writeMbps mediante eventos reales de input', async () => {
    spyOn(products, 'getById').and.resolveTo(structuredClone(COMPONENT_PRODUCT));
    await setup('edit', PRODUCT.id);
    const { fixture, component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;
    const read = element.querySelector<HTMLInputElement>('#spec-readMbps')!;
    const write = element.querySelector<HTMLInputElement>('#spec-writeMbps')!;

    read.value = '';
    read.dispatchEvent(new Event('input', { bubbles: true }));
    write.value = '';
    write.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    await internals.submit();

    expect(products.updates.length).toBe(1);
  });

  it('convierte números escritos en los inputs reales de Componente', async () => {
    spyOn(products, 'getById').and.resolveTo(structuredClone(COMPONENT_PRODUCT));
    await setup('edit', PRODUCT.id);
    const { fixture, component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;
    const read = element.querySelector<HTMLInputElement>('#spec-readMbps')!;
    const write = element.querySelector<HTMLInputElement>('#spec-writeMbps')!;

    read.value = '5000';
    read.dispatchEvent(new Event('input', { bubbles: true }));
    write.value = '4000';
    write.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    await internals.submit();

    expect(products.updates.length).toBe(1);
    expect(products.updates[0]?.input.specs).toEqual(
      jasmine.objectContaining({
        readMbps: 5000,
        writeMbps: 4000
      })
    );
  });

  it('recupera un borrador de Componente con cadenas vacías en opcionales', async () => {
    new ProductDraftStore().save(
      'edit',
      {
        ...DRAFT_FORM,
        category: 'component',
        name: 'NovaRAM desde borrador',
        specs: JSON.stringify({
          kind: 'ram',
          capacityGb: 16,
          interface: 'DDR5',
          formFactor: 'SO-DIMM',
          readMbps: '',
          writeMbps: '',
          speedMhz: 5600
        })
      },
      { productId: COMPONENT_PRODUCT.id, baseVersion: COMPONENT_PRODUCT.version }
    );
    spyOn(products, 'getById').and.resolveTo(structuredClone(COMPONENT_PRODUCT));
    await setup('edit', PRODUCT.id);
    const { component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;

    expect(
      element.querySelector<HTMLInputElement>('#spec-readMbps')?.value
    ).toBe('');
    expect(
      element.querySelector<HTMLInputElement>('#spec-writeMbps')?.value
    ).toBe('');

    await internals.submit();

    expect(products.updates.length).toBe(1);
  });

  it('edita un Componente sin perder sus especificaciones guardadas', async () => {
    spyOn(products, 'getById').and.resolveTo(structuredClone(COMPONENT_PRODUCT));
    await setup('edit', PRODUCT.id);
    const { component, element } = await createEditFixture();
    const internals = component as unknown as FormInternals;

    expect(
      element.querySelector<HTMLInputElement>('#spec-speedMhz')?.value
    ).toBe('5600');
    expect(
      element.querySelector<HTMLInputElement>('#spec-readMbps')?.value
    ).toBe('');

    await internals.submit();

    expect(products.updates.length).toBe(1);
    expect(products.updates[0]?.input.specs).toEqual(COMPONENT_PRODUCT.specs);
  });

  it('restaura las especificaciones de un borrador de alta compatible', async () => {
    new ProductDraftStore().save('create', {
      ...DRAFT_FORM,
      id: 'lap-902',
      specs: JSON.stringify({ ...PRODUCT.specs, os: 'macOS', ramGb: 24 })
    });

    await setup('create');
    const { component } = createFixture();
    const internals = component as unknown as FormInternals;

    expect(internals.specsGroup.get('os')?.value).toBe('macOS');
    expect(internals.specsGroup.get('ramGb')?.value).toBe(24);
  });

  it('muestra el tipo técnico bloqueado y permite cambiar la categoría comercial en edición', async () => {
    await setup('edit', PRODUCT.id);
    const { fixture, element } = await createEditFixture();

    const technical = element.querySelector<HTMLSelectElement>('#p-category')!;
    expect(technical.disabled).toBe(true);
    expect(element.textContent).toContain('Tipo técnico');

    const commercial = element.querySelector<HTMLSelectElement>(
      '#p-commercial-category'
    )!;
    expect(commercial).not.toBeNull();
    expect(commercial.value).toBe('cat-laptops');
    expect(commercial.textContent).toContain('Sin categoría');

    commercial.value = 'cat-perifericos';
    commercial.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(categories.assigned).toEqual([
      { categoryId: 'cat-perifericos', productId: PRODUCT.id }
    ]);
    expect(commercial.value).toBe('cat-perifericos');
    expect(element.textContent).toContain(
      'Categoría comercial actualizada a «Periféricos».'
    );
    // La reasignación no guarda el producto ni dispara el PATCH del producto.
    expect(products.updates.length).toBe(0);
  });

  it('muestra la categoría comercial al crear y la asigna tras crear el producto', async () => {
    await setup('create');
    const { fixture, component, element } = createFixture();
    await fixture.whenStable();
    fixture.detectChanges();
    const internals = component as unknown as FormInternals;

    const commercial = element.querySelector<HTMLSelectElement>(
      '#p-commercial-category'
    )!;
    expect(commercial).not.toBeNull();
    expect(commercial.value).toBe('uncategorized');
    expect(element.textContent).toContain('Se asignará al crear el producto.');

    commercial.value = 'cat-perifericos';
    commercial.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();

    fillCreateForm(internals);
    await internals.submit();
    fixture.detectChanges();

    expect(products.creates.length).toBe(1);
    expect(categories.assigned).toEqual([
      { categoryId: 'cat-perifericos', productId: 'lap-902' }
    ]);
  });

  it('informa si el producto se creó pero falló la asignación comercial', async () => {
    await setup('create');
    const { fixture, component, element } = createFixture();
    await fixture.whenStable();
    fixture.detectChanges();
    const internals = component as unknown as FormInternals;

    spyOn(categories, 'assign').and.rejectWith(new Error('fallo'));
    fillCreateForm(internals);
    await internals.submit();
    fixture.detectChanges();

    expect(products.creates.length).toBe(1);
    expect(element.textContent).toContain('categoría comercial');
  });
});
