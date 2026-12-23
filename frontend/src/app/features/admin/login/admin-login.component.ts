import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { describeHttpError } from '../../../core/utils/api-error';
import {
  clearRememberedEmail,
  readRememberedEmail,
  saveRememberedEmail
} from '../../../core/utils/admin-preferences';

@Component({
  selector: 'app-admin-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="mx-auto w-full max-w-md py-10">
      <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
          Administración
        </p>
        <h1 class="mt-1 text-2xl font-bold text-white">Acceso restringido</h1>
        <p class="mt-2 text-sm text-slate-400">
          Inicia sesión con una cuenta con rol ADMIN. La sesión se guarda en una
          cookie httpOnly gestionada por el backend.
        </p>

        <form class="mt-6 space-y-4" [formGroup]="form" (ngSubmit)="submit()">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-300" for="email">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              autocomplete="username"
              formControlName="email"
              class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="mt-1 text-xs text-rose-300">
                Introduce un correo electrónico válido.
              </p>
            }
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-300" for="password">
              Contraseña
            </label>
            <div class="relative">
              <input
                id="password"
                [type]="showPassword() ? 'text' : 'password'"
                autocomplete="current-password"
                formControlName="password"
                class="w-full rounded-xl border border-slate-700 bg-slate-950/60 py-2 pl-3 pr-11 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-xl text-slate-400 transition hover:text-cyan-300"
                [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                [attr.title]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                [attr.aria-pressed]="showPassword()"
                (click)="togglePassword()"
              >
                @if (showPassword()) {
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-5 w-5" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M10.6 5.2A10.9 10.9 0 0112 5c5.5 0 9 6 9 7a11.7 11.7 0 01-2.4 3.3M6.1 6.6C4 8.2 3 10.2 3 12c0 1 3.5 7 9 7a10.9 10.9 0 004.4-.9" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9.9 9.9a3 3 0 004.2 4.2" />
                  </svg>
                } @else {
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-5 w-5" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                }
              </button>
            </div>
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="mt-1 text-xs text-rose-300">
                La contraseña debe tener entre 12 y 128 caracteres.
              </p>
            }
          </div>

          <label
            class="flex items-center gap-2 text-xs text-slate-300"
            for="remember"
          >
            <input
              id="remember"
              type="checkbox"
              formControlName="remember"
              class="h-4 w-4 rounded border-slate-700 bg-slate-950"
              (change)="onRememberChange()"
            />
            Recuérdame
          </label>

          @if (error()) {
            <div
              class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
              role="alert"
            >
              {{ error() }}
            </div>
          }

          <button
            type="submit"
            class="w-full rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
            [disabled]="submitting()"
          >
            {{ submitting() ? 'Comprobando…' : 'Entrar' }}
          </button>
        </form>

        <p class="mt-6 text-center text-xs text-slate-500">
          <a class="text-cyan-400 hover:text-cyan-300" routerLink="/">Volver a la tienda</a>
        </p>
      </div>
    </section>
  `
})
export class AdminLoginComponent implements OnInit {
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(128)]],
    remember: [false]
  });

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  constructor() {
    void this.auth.ensureSession().then((authenticated) => {
      if (authenticated && this.auth.isAdmin()) {
        void this.router.navigateByUrl(this.returnUrl());
      }
    });
  }

  ngOnInit(): void {
    const remembered = readRememberedEmail();

    if (remembered !== null) {
      this.form.patchValue({ email: remembered, remember: true });
    }
  }

  protected togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  protected onRememberChange(): void {
    if (this.form.controls.remember.value === true) {
      const email = this.form.controls.email.value.trim();

      if (email.length > 0) {
        saveRememberedEmail(email);
      }

      return;
    }

    clearRememberedEmail();
  }

  protected async submit(): Promise<void> {
    this.error.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);

    try {
      const { email, password, remember } = this.form.getRawValue();
      const user = await this.auth.login(email, password);

      if (user.role !== 'ADMIN') {
        await this.auth.logout();
        this.error.set('La cuenta no tiene rol ADMIN.');
        return;
      }

      if (remember) {
        saveRememberedEmail(email);
      } else {
        clearRememberedEmail();
      }

      await this.router.navigateByUrl(this.returnUrl());
    } catch (error) {
      this.error.set(describeHttpError(error));
    } finally {
      this.submitting.set(false);
    }
  }

  private returnUrl(): string {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl');

    return requested !== null && requested.startsWith('/admin')
      ? requested
      : '/admin/products';
  }
}
