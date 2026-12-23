import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_PRODUCT_IMAGE,
  ProductCardComponent
} from './product-card.component';
import type { Product } from '../../core/models/product.model';

// Datos de los dos productos usados en la comparación de extremo a extremo
// (lap-002 y mon-002), contrastados contra DynamoDB por db:verify-chat.
const LAP_002: Product = {
  id: 'lap-002',
  name: 'TechBook Pro 14',
  brand: 'NovaTech',
  category: 'laptop',
  price: 899,
  currency: 'USD',
  stock: 8,
  description:
    'Portátil de 14 pulgadas con Ryzen 7 y 16 GB de RAM para desarrollo y multitarea.',
  specs: {
    cpu: 'Ryzen 7 7735U',
    ramGb: 16,
    storageGb: 512,
    storageType: 'SSD',
    screenInches: 14,
    resolution: '2240x1400',
    gpu: 'Radeon 680M',
    os: 'Windows 11',
    weightKg: 1.4
  },
  inStock: true
};

const MON_002: Product = {
  id: 'mon-002',
  name: 'VisionView 27 QHD',
  brand: 'Lumina',
  category: 'monitor',
  price: 249,
  currency: 'USD',
  stock: 14,
  description:
    'Monitor de 27 pulgadas QHD con panel IPS y USB-C para productividad.',
  specs: {
    screenInches: 27,
    resolution: '2560x1440',
    panel: 'IPS',
    refreshHz: 100,
    responseMs: 4,
    aspectRatio: '16:9',
    ports: ['HDMI', 'DisplayPort', 'USB-C'],
    curved: false,
    speakers: true
  },
  inStock: true
};

describe('ProductCardComponent (comparación presentada en Angular)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCardComponent]
    }).compileComponents();
  });

  it('presenta el precio y las especificaciones reales de lap-002', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', LAP_002);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('TechBook Pro 14');
    expect(text).toContain('$899');
    expect(text).toContain('Ryzen 7 7735U');
    expect(text).toContain('16 GB');
    expect(text).toContain('Disponible');
  });

  it('presenta el precio y las especificaciones reales de mon-002', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', MON_002);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('VisionView 27 QHD');
    expect(text).toContain('$249');
    expect(text).toContain('IPS');
    expect(text).toContain('27"');
    expect(text).toContain('Disponible');
  });

  it('muestra Agotado cuando el stock es cero', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', {
      ...LAP_002,
      stock: 0,
      inStock: false
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Agotado');
    expect(text).not.toContain('Disponible');
  });

  it('prioriza la imagen principal de la galería sobre la heredada', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', {
      ...LAP_002,
      imageUrl: 'https://cdn.techstore.test/legacy.jpg',
      images: [
        {
          imageId: 'img-2',
          publicId: 'techstore/products/lap-002/img-2',
          secureUrl: 'https://res.cloudinary.com/demo/secondary.jpg',
          isPrimary: false,
          position: 1
        },
        {
          imageId: 'img-1',
          publicId: 'techstore/products/lap-002/img-1',
          secureUrl: 'https://res.cloudinary.com/demo/primary.jpg',
          isPrimary: true,
          position: 0
        }
      ]
    });
    fixture.detectChanges();

    const image = (fixture.nativeElement as HTMLElement).querySelector('img');
    expect(image?.getAttribute('src')).toContain('primary.jpg');
  });

  it('usa la imagen local por defecto si el producto no tiene fotografía', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', LAP_002);
    fixture.detectChanges();

    const image = (fixture.nativeElement as HTMLElement).querySelector('img');
    expect(image?.getAttribute('src')).toBe(DEFAULT_PRODUCT_IMAGE);
  });

  it('sustituye por la imagen por defecto cuando la URL falla al cargar', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', {
      ...LAP_002,
      imageUrl: 'https://cdn.invalido.test/no-existe.jpg'
    });
    fixture.detectChanges();

    const image = (fixture.nativeElement as HTMLElement).querySelector('img');
    expect(image?.getAttribute('src')).toContain('no-existe.jpg');

    image!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(image?.getAttribute('src')).toBe(DEFAULT_PRODUCT_IMAGE);
  });
});
