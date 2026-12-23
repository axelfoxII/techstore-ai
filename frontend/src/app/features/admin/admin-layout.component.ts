import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminAuthService } from '../../core/services/admin-auth.service';
import { describeHttpError } from '../../core/utils/api-error';

@Component({
  selector: 'app-admin-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <section class="space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
            Panel administrativo
          </p>
          <h1 class="text-2xl font-bold text-white">Gestión del catálogo</h1>
        </div>

        <div class="flex items-center gap-3 text-xs text-slate-400">
          @if (auth.user(); as user) {
            <span class="hidden sm:inline">{{ user.email }}</span>
          }
          <a
            routerLink="/"
            class="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 transition hover:border-cyan-500/60 hover:text-cyan-300"
          >
            Ver tienda
          </a>
          <button
            type="button"
            class="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            [disabled]="loggingOut()"
            (click)="logout()"
          >
            {{ loggingOut() ? 'Cerrando…' : 'Cerrar sesión' }}
          </button>
        </div>
      </header>

      @if (logoutError(); as message) {
        <div
          class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          {{ message }}
        </div>
      }

      <nav class="flex flex-wrap gap-2 border-b border-slate-800 pb-3 text-sm">
        <a
          routerLink="/admin/products"
          routerLinkActive="border-cyan-500 text-cyan-300"
          [routerLinkActiveOptions]="{ exact: false }"
          class="rounded-lg border border-transparent px-3 py-1.5 text-slate-300 transition hover:text-cyan-300"
        >
          Productos
        </a>
        <a
          routerLink="/admin/products/new"
          routerLinkActive="border-cyan-500 text-cyan-300"
          class="rounded-lg border border-transparent px-3 py-1.5 text-slate-300 transition hover:text-cyan-300"
        >
          Nuevo producto
        </a>
        <a
          routerLink="/admin/categories"
          routerLinkActive="border-cyan-500 text-cyan-300"
          class="rounded-lg border border-transparent px-3 py-1.5 text-slate-300 transition hover:text-cyan-300"
        >
          Categorías
        </a>
      </nav>

      <router-outlet />
    </section>
  `
})
export class AdminLayoutComponent {
  protected readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);

  protected readonly loggingOut = signal(false);
  protected readonly logoutError = signal<string | null>(null);

  protected async logout(): Promise<void> {
    if (this.loggingOut()) {
      return;
    }

    this.loggingOut.set(true);
    this.logoutError.set(null);

    try {
      await this.auth.logout();
      await this.router.navigateByUrl('/admin/login');
    } catch (error) {
      this.logoutError.set(
        `No se pudo cerrar la sesión en el servidor. ${describeHttpError(error)}`
      );
    } finally {
      this.loggingOut.set(false);
    }
  }
}
