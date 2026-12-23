import { TestBed } from '@angular/core/testing';
import { ProductDetailModalComponent } from './product-detail-modal.component';
import { DEFAULT_PRODUCT_IMAGE } from './product-card.component';
import type { Product } from '../../core/models/product.model';

const PRODUCT: Product = {
  id: 'lap-777',
  name: 'TechBook Modal 15',
  brand: 'NovaTech',
  category: 'laptop',
  price: 1199,
  currency: 'USD',
  stock: 3,
  description: 'Portátil de prueba con galería para el modal de detalle.',
  keywords: ['laptop', 'modal', 'galeria'],
  specs: {
    cpu: 'Ryzen 9 8945HS',
    ramGb: 32,
    storageGb: 1024,
    storageType: 'SSD',
    screenInches: 15.6,
    resolution: '2560x1600',
    gpu: 'Radeon 780M',
    os: 'Windows 11',
    weightKg: 1.7
  },
  inStock: true,
  images: [
    {
      imageId: 'img-secondary',
      publicId: 'techstore/products/lap-777/secondary',
      secureUrl: 'https://res.cloudinary.com/demo/secondary.jpg',
      isPrimary: false,
      position: 1
    },
    {
      imageId: 'img-primary',
      publicId: 'techstore/products/lap-777/primary',
      secureUrl: 'https://res.cloudinary.com/demo/primary.jpg',
      isPrimary: true,
      position: 0
    }
  ]
};

describe('ProductDetailModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDetailModalComponent]
    }).compileComponents();
  });

  function create(product: Product = PRODUCT) {
    const fixture = TestBed.createComponent(ProductDetailModalComponent);
    fixture.componentRef.setInput('product', product);
    fixture.detectChanges();

    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('presenta los datos reales del producto y su galería', () => {
    const { element } = create();
    const text = element.textContent ?? '';

    expect(text).toContain('TechBook Modal 15');
    expect(text).toContain('NovaTech');
    expect(text).toContain('$1,199');
    expect(text).toContain('Disponible');
    expect(text).toContain('Ryzen 9 8945HS');
    expect(text).toContain('32 GB');
    expect(element.querySelectorAll('button[aria-label^="Ver imagen"]').length).toBe(2);
  });

  it('muestra Garantía en las especificaciones cuando el producto la tiene', () => {
    const { element } = create({
      ...PRODUCT,
      warranty: { duration: 12, unit: 'months' }
    });
    const text = element.textContent ?? '';

    expect(text).toContain('Garantía');
    expect(text).toContain('12 meses');
  });

  it('no muestra la fila Garantía cuando el producto no la tiene', () => {
    const { element } = create();
    const text = element.textContent ?? '';

    expect(text).not.toContain('Garantía');
  });

  it('abre en la imagen principal y permite cambiar de miniatura', () => {
    const { fixture, element } = create();
    const main = element.querySelector<HTMLImageElement>(
      'img[alt="TechBook Modal 15"]'
    );
    const thumbnails = Array.from(
      element.querySelectorAll<HTMLButtonElement>('button[aria-label^="Ver imagen"]')
    );

    expect(main?.src).toContain('primary.jpg');

    thumbnails[1]!.click();
    fixture.detectChanges();

    expect(main?.src).toContain('secondary.jpg');
  });

  it('usa la imagen local por defecto cuando el producto no tiene fotos', () => {
    const { element } = create({ ...PRODUCT, images: [], imageUrl: undefined });
    const main = element.querySelector<HTMLImageElement>(
      'img[alt="TechBook Modal 15"]'
    );

    expect(main?.getAttribute('src')).toBe(DEFAULT_PRODUCT_IMAGE);
  });

  it('usa la imagen por defecto si la fotografía falla al cargar', () => {
    const { fixture, element } = create();
    const main = element.querySelector<HTMLImageElement>(
      'img[alt="TechBook Modal 15"]'
    );

    main!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(main?.getAttribute('src')).toBe(DEFAULT_PRODUCT_IMAGE);
  });

  it('se cierra con el botón, con Escape y con el fondo', () => {
    const { fixture, element } = create();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => {
      closed += 1;
    });

    element
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Cerrar detalle del producto"]'
      )!
      .click();
    expect(closed).toBe(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(2);

    const backdrop = element.querySelector<HTMLElement>('[role="dialog"]');
    backdrop!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(closed).toBe(3);
  });
});
