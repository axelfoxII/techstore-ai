import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { AdminAuthService } from './admin-auth.service';
import { environment } from '../../../environments/environment';

const ADMIN_USER = {
  userId: 'usr-11111111-1111-1111-1111-111111111111',
  email: 'admin@techstore.local',
  displayName: 'Admin Demo',
  role: 'ADMIN',
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
} as const;

describe('AdminAuthService', () => {
  let service: AdminAuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AdminAuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('inicia sesión con credenciales y cookie httpOnly', async () => {
    const pending = service.login('admin@techstore.local', 'contrasena-larga');

    const request = httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`);

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();
    expect(request.request.body).toEqual({
      email: 'admin@techstore.local',
      password: 'contrasena-larga'
    });

    request.flush({ user: ADMIN_USER });

    const user = await pending;

    expect(user.role).toBe('ADMIN');
    expect(service.isAdmin()).toBeTrue();
  });

  it('marca la sesión como anónima si /auth/me responde 401', async () => {
    const pending = service.ensureSession();

    const request = httpMock.expectOne(`${environment.apiBaseUrl}/auth/me`);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBeTrue();

    request.flush(
      { status: 'error', code: 'UNAUTHENTICATED', message: 'Sin sesión.' },
      { status: 401, statusText: 'Unauthorized' }
    );

    await expectAsync(pending).toBeResolvedTo(false);
    expect(service.isAdmin()).toBeFalse();
    expect(service.user()).toBeNull();
  });

  it('reutiliza una única petición de sesión mientras está en curso', async () => {
    const first = service.ensureSession();
    const second = service.ensureSession();

    const request = httpMock.expectOne(`${environment.apiBaseUrl}/auth/me`);
    request.flush({ user: ADMIN_USER });

    const [a, b] = await Promise.all([first, second]);

    expect(a).toBeTrue();
    expect(b).toBeTrue();
  });

  it('limpia el usuario aunque el cierre de sesión falle en el servidor', async () => {
    const login = service.login('admin@techstore.local', 'contrasena-larga');
    httpMock.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({ user: ADMIN_USER });
    await login;

    const logout = service.logout();
    const request = httpMock.expectOne(`${environment.apiBaseUrl}/auth/logout`);

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBeTrue();

    request.flush(
      { status: 'error', code: 'INTERNAL_ERROR', message: 'Fallo simulado.' },
      { status: 500, statusText: 'Server Error' }
    );

    await expectAsync(logout).toBeRejected();
    expect(service.user()).toBeNull();
  });
});
