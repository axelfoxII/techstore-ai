import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminCategoriesService } from '../../../core/services/admin-categories.service';
import { describeHttpError } from '../../../core/utils/api-error';
import type {
  AdminCategory,
  AdminProduct
} from '../../../core/models/admin.model';

const RESERVED_ID = 'uncategorized';

/**
 * Gestión de categorías comerciales.
 *
 * «Sin categoría» se muestra siempre pero no admite renombrar, desactivar ni
 * eliminar. Una categoría con productos tampoco se elimina: primero hay que
 * reasignarlos. Los productos nunca se borran al vaciar una categoría.
 */
@Component({
  selector: 'app-admin-category-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <section class="space-y-5">
      <div>
        <h2 class="text-lg font-semibold text-white">Categorías comerciales</h2>
        <p class="text-xs text-slate-400">
          Agrupan el catálogo para la tienda. No cambian la categoría técnica del
          producto ni sus datos, precio, stock, imágenes o garantía.
        </p>
      </div>

      <div
        class="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs text-slate-400"
      >
        La categoría <strong class="text-slate-200">«Sin categoría»</strong> es
        permanente y no se puede renombrar, desactivar ni eliminar. Sirve como
        destino seguro al vaciar otra categoría. Solo se pueden eliminar
        categorías vacías.
      </div>

      <form class="flex flex-wrap items-end gap-3" (ngSubmit)="create()">
        <div class="min-w-[16rem] flex-1">
          <label class="mb-1 block text-xs font-medium text-slate-300" for="new-category">
            Nueva categoría
          </label>
          <input
            id="new-category"
            name="newCategory"
            [ngModel]="newName()"
            (ngModelChange)="newName.set($event)"
            maxlength="60"
            placeholder="Ej. Accesorios gamer"
            class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            [disabled]="creating()"
          />
        </div>
        <button
          type="submit"
          class="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          [disabled]="creating() || newName().trim().length < 2"
        >
          {{ creating() ? 'Creando…' : 'Crear categoría' }}
        </button>
      </form>

      @if (error(); as message) {
        <div
          class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          <p>{{ message }}</p>
          <button
            type="button"
            class="mt-2 rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs font-medium text-rose-100 transition hover:bg-rose-500/20"
            (click)="reload()"
          >
            Reintentar
          </button>
        </div>
      }

      @if (actionError(); as message) {
        <div
          class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
          role="alert"
        >
          {{ message }}
        </div>
      }

      @if (loading() && categories().length === 0) {
        <div class="space-y-3" aria-live="polite">
          @for (row of [1, 2, 3]; track row) {
            <div class="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"></div>
          }
          <p class="text-xs text-slate-400">Cargando categorías…</p>
        </div>
      }

      @if (!loading() && !error() && categories().length === 0) {
        <div class="rounded-2xl border border-slate-800 bg-slate-900/60 px-6 py-10 text-center">
          <p class="text-sm font-medium text-slate-200">No hay categorías.</p>
        </div>
      }

      @if (categories().length > 0) {
        <ul class="space-y-3">
          @for (category of categories(); track category.id) {
            <li class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div class="min-w-0">
                  @if (editingId() === category.id) {
                    <div class="flex flex-wrap items-center gap-2">
                      <input
                        [id]="'rename-' + category.id"
                        name="rename"
                        [ngModel]="editingName()"
                        (ngModelChange)="editingName.set($event)"
                        maxlength="60"
                        class="rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
                        [disabled]="busyId() !== null"
                      />
                      <button
                        type="button"
                        class="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50"
                        (click)="saveRename(category)"
                        [disabled]="busyId() !== null || editingName().trim().length < 2"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        class="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                        (click)="cancelRename()"
                        [disabled]="busyId() !== null"
                      >
                        Cancelar
                      </button>
                    </div>
                  } @else {
                    <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                      {{ category.name }}
                      @if (category.isReserved) {
                        <span
                          class="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-cyan-200"
                        >
                          Reservada
                        </span>
                      }
                      @if (!category.isActive) {
                        <span
                          class="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-amber-200"
                        >
                          Inactiva
                        </span>
                      }
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      {{ category.productCount }} producto(s) · v{{ category.version }}
                    </p>
                  }
                </div>

                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
                    (click)="toggleProducts(category)"
                  >
                    {{ expandedId() === category.id ? 'Ocultar productos' : 'Ver productos' }}
                  </button>

                  @if (!category.isReserved) {
                    <button
                      type="button"
                      class="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 transition hover:border-slate-500 disabled:opacity-50"
                      (click)="startRename(category)"
                      [disabled]="busyId() !== null"
                    >
                      Renombrar
                    </button>
                    <button
                      type="button"
                      class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                      (click)="toggleActive(category)"
                      [disabled]="busyId() !== null"
                    >
                      {{ category.isActive ? 'Desactivar' : 'Activar' }}
                    </button>
                    <button
                      type="button"
                      class="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                      (click)="openDelete(category)"
                      [disabled]="busyId() !== null || category.productCount > 0"
                      [title]="
                        category.productCount > 0
                          ? 'Reasigna sus productos antes de eliminar'
                          : 'Eliminar categoría vacía'
                      "
                    >
                      Eliminar
                    </button>
                  }
                </div>
              </div>

              @if (expandedId() === category.id) {
                <div class="mt-4 space-y-3 border-t border-slate-800 pt-4">
                  @if (productsError(); as message) {
                    <div
                      class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                      role="alert"
                    >
                      {{ message }}
                    </div>
                  }

                  @if (productsLoading() && categoryProducts().length === 0) {
                    <p class="text-xs text-slate-400" aria-live="polite">
                      Cargando productos…
                    </p>
                  }

                  @if (!productsLoading() && categoryProducts().length === 0 && !productsError()) {
                    <p class="text-xs text-slate-400">Esta categoría no tiene productos.</p>
                  }

                  @if (categoryProducts().length > 0) {
                    <ul class="space-y-2">
                      @for (product of categoryProducts(); track product.id) {
                        <li
                          class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2"
                        >
                          <div class="min-w-0">
                            <p class="truncate text-xs font-medium text-slate-200">
                              {{ product.name }}
                              @if (product.isDeleted) {
                                <span class="ml-1 text-[10px] uppercase text-rose-300">Eliminado</span>
                              }
                            </p>
                            <p class="truncate text-[11px] text-slate-500">
                              {{ product.id }} · {{ product.brand }}
                            </p>
                          </div>
                          @if (category.id !== reservedId) {
                            <button
                              type="button"
                              class="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-50"
                              (click)="moveToUncategorized(product)"
                              [disabled]="movingId() !== null"
                            >
                              @if (movingId() === product.id) {
                                Moviendo…
                              } @else {
                                Mover a «Sin categoría»
                              }
                            </button>
                          }
                        </li>
                      }
                    </ul>
                  }

                  @if (productsHasMore()) {
                    <button
                      type="button"
                      class="rounded-xl border border-slate-700 px-3 py-1.5 text-xs text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-50"
                      (click)="loadMoreProducts()"
                      [disabled]="productsLoading()"
                    >
                      Cargar más
                    </button>
                  }
                </div>
              }
            </li>
          }
        </ul>

        @if (hasMore()) {
          <div class="flex justify-center">
            <button
              type="button"
              class="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-50"
              (click)="loadMore()"
              [disabled]="loading()"
            >
              Cargar más categorías
            </button>
          </div>
        }
      }

      @if (deleteTarget(); as target) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div class="w-full max-w-lg space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h3 class="text-base font-semibold text-white">
              Eliminar {{ target.name }}
            </h3>
            <p class="text-sm text-slate-300">
              Se eliminará solo la categoría (versión {{ target.version }}), no los
              productos. Esta acción no se puede deshacer.
            </p>

            @if (deleteError(); as message) {
              <div
                class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                role="alert"
              >
                {{ message }}
              </div>
            }

            <div class="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                class="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-slate-500"
                (click)="closeDelete()"
                [disabled]="deleting()"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-rose-400 disabled:opacity-50"
                (click)="confirmDelete()"
                [disabled]="deleting()"
              >
                {{ deleting() ? 'Eliminando…' : 'Confirmar eliminación' }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `
})
export class AdminCategoryListComponent {
  private readonly categoriesService = inject(AdminCategoriesService);

  protected readonly reservedId = RESERVED_ID;
  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly hasMore = computed(() => this.nextCursor() !== null);

  protected readonly newName = signal('');
  protected readonly creating = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly editingName = signal('');
  protected readonly actionError = signal<string | null>(null);

  protected readonly expandedId = signal<string | null>(null);
  protected readonly categoryProducts = signal<AdminProduct[]>([]);
  protected readonly productsLoading = signal(false);
  protected readonly productsError = signal<string | null>(null);
  protected readonly productsCursor = signal<string | null>(null);
  protected readonly productsHasMore = computed(
    () => this.productsCursor() !== null
  );
  protected readonly movingId = signal<string | null>(null);

  protected readonly deleteTarget = signal<AdminCategory | null>(null);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly deleting = signal(false);

  private requestToken = 0;

  constructor() {
    void this.reload();
  }

  protected async reload(): Promise<void> {
    const token = ++this.requestToken;
    this.loading.set(true);
    this.error.set(null);
    this.nextCursor.set(null);

    try {
      const response = await this.categoriesService.list({ limit: 50 });

      if (token !== this.requestToken) {
        return;
      }

      this.categories.set(response.items);
      this.nextCursor.set(response.nextCursor ?? null);
    } catch (error) {
      if (token === this.requestToken) {
        this.error.set(describeHttpError(error));
      }
    } finally {
      if (token === this.requestToken) {
        this.loading.set(false);
      }
    }
  }

  protected async loadMore(): Promise<void> {
    const cursor = this.nextCursor();

    if (cursor === null || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      const response = await this.categoriesService.list({ limit: 50, cursor });
      this.categories.update((current) => [...current, ...response.items]);
      this.nextCursor.set(response.nextCursor ?? null);
    } catch (error) {
      this.error.set(describeHttpError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async create(): Promise<void> {
    const name = this.newName().trim();

    if (name.length < 2 || this.creating()) {
      return;
    }

    this.creating.set(true);
    this.actionError.set(null);

    try {
      await this.categoriesService.create({ name });
      this.newName.set('');
      await this.reload();
    } catch (error) {
      this.actionError.set(describeHttpError(error));
    } finally {
      this.creating.set(false);
    }
  }

  protected startRename(category: AdminCategory): void {
    this.actionError.set(null);
    this.editingId.set(category.id);
    this.editingName.set(category.name);
  }

  protected cancelRename(): void {
    if (this.busyId() !== null) {
      return;
    }

    this.editingId.set(null);
    this.editingName.set('');
  }

  protected async saveRename(category: AdminCategory): Promise<void> {
    const name = this.editingName().trim();

    if (name.length < 2 || this.busyId() !== null) {
      return;
    }

    this.busyId.set(category.id);
    this.actionError.set(null);

    try {
      await this.categoriesService.update(category.id, {
        name,
        expectedVersion: category.version
      });
      this.editingId.set(null);
      this.editingName.set('');
      await this.reload();
    } catch (error) {
      this.actionError.set(describeHttpError(error));
    } finally {
      this.busyId.set(null);
    }
  }

  protected async toggleActive(category: AdminCategory): Promise<void> {
    if (this.busyId() !== null) {
      return;
    }

    this.busyId.set(category.id);
    this.actionError.set(null);

    try {
      await this.categoriesService.update(category.id, {
        isActive: !category.isActive,
        expectedVersion: category.version
      });
      await this.reload();
    } catch (error) {
      this.actionError.set(describeHttpError(error));
    } finally {
      this.busyId.set(null);
    }
  }

  protected async toggleProducts(category: AdminCategory): Promise<void> {
    if (this.expandedId() === category.id) {
      this.expandedId.set(null);
      this.categoryProducts.set([]);
      this.productsCursor.set(null);
      this.productsError.set(null);
      return;
    }

    this.expandedId.set(category.id);
    this.categoryProducts.set([]);
    this.productsCursor.set(null);
    await this.loadCategoryProducts(category.id);
  }

  private async loadCategoryProducts(categoryId: string): Promise<void> {
    this.productsLoading.set(true);
    this.productsError.set(null);

    try {
      const response = await this.categoriesService.listProducts(categoryId, {
        limit: 20
      });

      if (this.expandedId() !== categoryId) {
        return;
      }

      this.categoryProducts.set(response.items);
      this.productsCursor.set(response.nextCursor ?? null);
    } catch (error) {
      if (this.expandedId() === categoryId) {
        this.productsError.set(describeHttpError(error));
      }
    } finally {
      this.productsLoading.set(false);
    }
  }

  protected async loadMoreProducts(): Promise<void> {
    const categoryId = this.expandedId();
    const cursor = this.productsCursor();

    if (categoryId === null || cursor === null || this.productsLoading()) {
      return;
    }

    this.productsLoading.set(true);
    this.productsError.set(null);

    try {
      const response = await this.categoriesService.listProducts(categoryId, {
        limit: 20,
        cursor
      });

      if (this.expandedId() !== categoryId) {
        return;
      }

      this.categoryProducts.update((current) => [...current, ...response.items]);
      this.productsCursor.set(response.nextCursor ?? null);
    } catch (error) {
      this.productsError.set(describeHttpError(error));
    } finally {
      this.productsLoading.set(false);
    }
  }

  /**
   * Reasigna a «Sin categoría». El producto conserva todos sus datos; solo
   * cambia la asociación comercial.
   */
  protected async moveToUncategorized(product: AdminProduct): Promise<void> {
    if (this.movingId() !== null) {
      return;
    }

    this.movingId.set(product.id);
    this.actionError.set(null);

    try {
      await this.categoriesService.assign(RESERVED_ID, product.id);
      this.categoryProducts.update((current) =>
        current.filter((item) => item.id !== product.id)
      );
      await this.reload();
    } catch (error) {
      this.actionError.set(describeHttpError(error));
    } finally {
      this.movingId.set(null);
    }
  }

  protected openDelete(category: AdminCategory): void {
    this.deleteError.set(null);
    this.deleteTarget.set(category);
  }

  protected closeDelete(): void {
    if (this.deleting()) {
      return;
    }

    this.deleteTarget.set(null);
    this.deleteError.set(null);
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deleteTarget();

    if (target === null || this.deleting()) {
      return;
    }

    this.deleting.set(true);
    this.deleteError.set(null);

    try {
      await this.categoriesService.remove(target.id, target.version);
      this.deleteTarget.set(null);

      if (this.expandedId() === target.id) {
        this.expandedId.set(null);
        this.categoryProducts.set([]);
      }

      await this.reload();
    } catch (error) {
      this.deleteError.set(describeHttpError(error));
    } finally {
      this.deleting.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeDelete();
  }
}
