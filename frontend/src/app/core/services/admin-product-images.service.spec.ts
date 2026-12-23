import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { AdminProductImagesService } from './admin-product-images.service';
import { environment } from '../../../environments/environment';

const BASE = `${environment.apiBaseUrl}/admin/products/lap-001/images`;

const GALLERY = { productId: 'lap-001', count: 0, images: [] };

describe('AdminProductImagesService', () => {
  let service: AdminProductImagesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AdminProductImagesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista la galería con credenciales de sesión', async () => {
    const pending = service.list('lap-001');

    const request = httpMock.expectOne(BASE);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBeTrue();

    request.flush(GALLERY);
    await pending;
  });

  it('sube el archivo en el campo multipart "image"', async () => {
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'foto.png', {
      type: 'image/png'
    });

    const pending = service.upload('lap-001', file);

    const request = httpMock.expectOne(BASE);
    const body = request.request.body as FormData;

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();
    expect(body instanceof FormData).toBeTrue();
    const sent = body.get('image') as File;
    expect(sent.name).toBe('foto.png');
    expect(sent.type).toBe('image/png');
    expect(sent.size).toBe(file.size);

    request.flush({ ...GALLERY, image: { imageId: 'img-1' } });
    await pending;
  });

  it('marca una imagen como principal mediante PATCH', async () => {
    const pending = service.setPrimary('lap-001', 'img-2');

    const request = httpMock.expectOne(`${BASE}/img-2/primary`);

    expect(request.request.method).toBe('PATCH');
    expect(request.request.withCredentials).toBeTrue();

    request.flush(GALLERY);
    await pending;
  });

  it('elimina una imagen mediante DELETE y devuelve el resultado físico', async () => {
    const pending = service.remove('lap-001', 'img-3');

    const request = httpMock.expectOne(`${BASE}/img-3`);

    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBeTrue();

    request.flush({
      ...GALLERY,
      galleryRemoved: true,
      removedImageId: 'img-3',
      file: { status: 'deleted', storageKey: 'products/lap-001/img-3.png' }
    });

    const result = await pending;
    expect(result.file.status).toBe('deleted');
  });
});
