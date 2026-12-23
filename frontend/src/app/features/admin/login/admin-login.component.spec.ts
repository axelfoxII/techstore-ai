import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AdminLoginComponent } from './admin-login.component';
import { REMEMBERED_EMAIL_KEY } from '../../../core/utils/admin-preferences';
import { environment } from '../../../../environments/environment';

const ADMIN_USER = {
  userId: 'usr-11111111-1111-1111-1111-111111111111',
  email: 'admin@techstore.test',
  displayName: 'Admin Demo',
  role: 'ADMIN',
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
} as const;

interface LoginInternals {
  form: {
    controls: {
      email: { setValue: (value: string) => void };
      password: { setValue: (value: string) => void };
      remember: { setValue: (value: boolean) => void };
    };
  };
  submit: () => Promise<void>;
}

describe('AdminLoginComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  function createComponent(): {
    fixture: ComponentFixture<AdminLoginComponent>;
    element: HTMLElement;
    component: AdminLoginComponent;
  } {
    const fixture = TestBed.createComponent(AdminLoginComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${environment.apiBaseUrl}/auth/me`)
      .flush(
        { status: 'error', code: 'UNAUTHENTICATED', message: 'Sin sesión.' },
        { status: 401, statusText: 'Unauthorized' }
      );

    fixture.detectChanges();

    return {
      fixture,
      element: fixture.nativeElement as HTMLElement,
      component: fixture.componentInstance
    };
  }

  it('restaura el correo recordado y marca la casilla al volver', () => {
    localStorage.setItem(REMEMBERED_EMAIL_KEY, 'admin@techstore.test');

    const { element } = createComponent();
    const email = element.querySelector<HTMLInputElement>('#email');
    const remember = element.querySelector<HTMLInputElement>('#remember');

    expect(email?.value).toBe('admin@techstore.test');
    expect(remember?.checked).toBeTrue();
  });

  it('muestra y oculta la contraseña sin borrar lo escrito', () => {
    const { fixture, element, component } = createComponent();
    const internals = component as unknown as LoginInternals;
    const password = element.querySelector<HTMLInputElement>('#password');

    internals.form.controls.password.setValue('qwaszx#123456');
    fixture.detectChanges();

    expect(password?.type).toBe('password');
    expect(password?.value).toBe('qwaszx#123456');

    const toggle = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Mostrar contraseña"]'
    );
    toggle!.click();
    fixture.detectChanges();

    expect(password?.type).toBe('text');
    expect(password?.value).toBe('qwaszx#123456');

    const hide = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Ocultar contraseña"]'
    );
    hide!.click();
    fixture.detectChanges();

    expect(password?.type).toBe('password');
    expect(password?.value).toBe('qwaszx#123456');
  });

  it('elimina el correo guardado en cuanto se desmarca «Recuérdame»', () => {
    localStorage.setItem(REMEMBERED_EMAIL_KEY, 'admin@techstore.test');
    const { element } = createComponent();
    const remember = element.querySelector<HTMLInputElement>('#remember');

    expect(remember?.checked).toBeTrue();
    remember!.click();

    expect(localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull();
  });

  it('no guarda el correo si se inicia sesión sin marcar la casilla', async () => {
    const { component } = createComponent();
    const internals = component as unknown as LoginInternals;

    localStorage.setItem(REMEMBERED_EMAIL_KEY, 'anterior@techstore.test');

    internals.form.controls.email.setValue('nuevo@techstore.test');
    internals.form.controls.password.setValue('qwaszx#123456');
    internals.form.controls.remember.setValue(false);

    const submission = internals.submit();
    httpMock
      .expectOne(`${environment.apiBaseUrl}/auth/login`)
      .flush({ user: ADMIN_USER });

    await submission;

    expect(localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalled();
  });

  it('guarda el correo al iniciar sesión con la casilla marcada', async () => {
    const { component } = createComponent();
    const internals = component as unknown as LoginInternals;

    internals.form.controls.email.setValue('admin@techstore.test');
    internals.form.controls.password.setValue('qwaszx#123456');
    internals.form.controls.remember.setValue(true);

    const submission = internals.submit();
    httpMock
      .expectOne(`${environment.apiBaseUrl}/auth/login`)
      .flush({ user: ADMIN_USER });

    await submission;

    expect(localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBe(
      'admin@techstore.test'
    );
  });
});
