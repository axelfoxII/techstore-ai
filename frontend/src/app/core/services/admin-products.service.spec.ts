import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { AdminProductsService } from './admin-products.service';
import { environment } from '../../../environments/environment';
import type { ProductListResponse } from '../models/admin.model';

const EMPTY_PAGE: ProductListResponse = { items: [], count: 0 };
const BASE = `${environment.apiBaseUrl}/admin/products`;

describe('AdminProductsService', () => {
  let service: AdminProductsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AdminProductsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('consulta el listado administrativo con límite, búsqueda y categoría', async () => {
    const pending = service.list({ q: '  laptop  ', category: 'laptop', limit: 50 });

    const request = httpMock.expectOne(
      (candidate) => candidate.url === BASE
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.params.get('limit')).toBe('50');
    expect(request.request.params.get('q')).toBe('laptop');
    expect(request.request.params.get('category')).toBe('laptop');
    expect(request.request.params.has('cursor')).toBeFalse();
    expect(request.request.params.has('includeDeleted')).toBeFalse();

    request.flush(EMPTY_PAGE);

    await expectAsync(pending).toBeResolvedTo(EMPTY_PAGE);
  });

  it('no envía búsqueda vacía y conserva cursor y eliminados', async () => {
    const pending = service.list({
      q: '   ',
      cursor: 'cursor-2',
      limit: 20,
      includeDeleted: true
    });

    const request = httpMock.expectOne((candidate) => candidate.url === BASE);

    expect(request.request.params.has('q')).toBeFalse();
    expect(request.request.params.has('category')).toBeFalse();
    expect(request.request.params.get('cursor')).toBe('cursor-2');
    expect(request.request.params.get('includeDeleted')).toBe('true');

    request.flush(EMPTY_PAGE);
    await pending;
  });

  it('recupera un producto administrativo por id codificando el identificador', async () => {
    const pending = service.getById('lap-001');

    const request = httpMock.expectOne(`${BASE}/lap-001`);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBeTrue();
    request.flush({ id: 'lap-001' });

    await expectAsync(pending).toBeResolved();
  });

  it('crea un producto mediante POST autenticado', async () => {
    const input = {
      id: 'lap-900',
      category: 'laptop' as const,
      name: 'Portátil de prueba',
      brand: 'TestBrand',
      price: 1000,
      currency: 'USD' as const,
      stock: 1,
      description: 'Descripción suficientemente larga para el esquema.',
      keywords: ['prueba', 'laptop', 'admin'],
      specs: { cpu: 'Ryzen 5', ramGb: 8 }
    };

    const pending = service.create(input);
    const request = httpMock.expectOne(BASE);

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.body).toEqual(input);
    request.flush({ id: 'lap-900' });

    await expectAsync(pending).toBeResolved();
  });

  it('actualiza con expectedVersion y elimina mediante baja lógica', async () => {
    const update = service.update('lap-900', {
      expectedVersion: 2,
      price: 1200
    });
    const patch = httpMock.expectOne(`${BASE}/lap-900`);

    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ expectedVersion: 2, price: 1200 });
    expect(patch.request.withCredentials).toBeTrue();
    patch.flush({ id: 'lap-900', version: 3 });
    await update;

    const remove = service.remove('lap-900', 3);
    const deletion = httpMock.expectOne(`${BASE}/lap-900`);

    expect(deletion.request.method).toBe('DELETE');
    expect(deletion.request.body).toEqual({ expectedVersion: 3 });
    expect(deletion.request.withCredentials).toBeTrue();
    deletion.flush({ id: 'lap-900', isDeleted: true });
    await remove;
  });
});
