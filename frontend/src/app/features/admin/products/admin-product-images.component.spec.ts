import {
  ComponentFixture,
  fakeAsync,
  flushMicrotasks,
  TestBed
} from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AdminProductImagesComponent } from './admin-product-images.component';
import { AdminProductImagesService } from '../../../core/services/admin-product-images.service';
import { AdminProductsService } from '../../../core/services/admin-products.service';
import type {
  AdminProduct,
  AdminProductImage,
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
  specs: { cpu: 'Ryzen 5', ramGb: 8 },
  inStock: true,
  isDeleted: false,
  version: 1
};

const IMAGE: AdminProductImage = {
  imageId: 'img-1',
  publicId: 'products/lap-001/img-1',
  secureUrl: '/media/products/lap-001/img-1.png',
  format: 'png',
  isPrimary: true,
  position: 0
};

class FakeGallery {
  gallery: GalleryResponse = {
    productId: PRODUCT.id,
    count: 1,
    images: [IMAGE]
  };

  async list(): Promise<GalleryResponse> {
    return this.gallery;
  }

  async upload(): Promise<never> {
    throw new Error('no usado');
  }

  async replace(): Promise<never> {
    throw new Error('no usado');
  }

  async setPrimary(): Promise<never> {
    throw new Error('no usado');
  }

  async remove(): Promise<never> {
    throw new Error('no usado');
  }
}

class FakeProducts {
  product: AdminProduct = PRODUCT;

  async getById(): Promise<AdminProduct> {
    return this.product;
  }
}

describe('AdminProductImagesComponent', () => {
  let gallery: FakeGallery;
  let products: FakeProducts;

  beforeEach(async () => {
    gallery = new FakeGallery();
    products = new FakeProducts();

    await TestBed.configureTestingModule({
      imports: [AdminProductImagesComponent],
      providers: [
        provideRouter([]),
        { provide: AdminProductImagesService, useValue: gallery },
        { provide: AdminProductsService, useValue: products },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => PRODUCT.id } } }
        }
      ]
    }).compileComponents();
  });

  function create(): ComponentFixture<AdminProductImagesComponent> {
    const fixture = TestBed.createComponent(AdminProductImagesComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('mantiene editable la galería de un producto inactivo', fakeAsync(() => {
    products.product = {
      ...PRODUCT,
      isDeleted: true,
      deletedAt: '2026-12-06T00:00:00.000Z',
      version: 2
    };
    gallery.gallery = {
      productId: PRODUCT.id,
      count: 1,
      images: [{ ...IMAGE, isPrimary: false }]
    };

    const fixture = create();
    flushMicrotasks();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('sigue siendo editable');
    expect(element.textContent).toContain('Añadir imagen');

    const primary = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Hacer principal')
    );
    expect(primary?.disabled).toBe(false);

    const remove = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Eliminar')
    );
    expect(remove?.disabled).toBe(false);
  }));

  it('bloquea la galería durante una purga fallida', fakeAsync(() => {
    products.product = {
      ...PRODUCT,
      isDeleted: true,
      purgeState: 'failed',
      purgeError: 'No se pudieron eliminar archivos.',
      version: 4
    };

    const fixture = create();
    flushMicrotasks();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain(
      'eliminación definitiva en curso o fallida'
    );
    expect(element.textContent).not.toContain('Añadir imagen');

    const remove = Array.from(element.querySelectorAll('button')).find(
      (button) => button.textContent?.includes('Eliminar')
    );
    expect(remove?.disabled).toBe(true);
  }));
});
