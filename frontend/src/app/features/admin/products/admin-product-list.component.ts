import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  OnDestroy,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminCategoriesService } from '../../../core/services/admin-categories.service';
import { AdminProductsService } from '../../../core/services/admin-products.service';
import { describeHttpError } from '../../../core/utils/api-error';
import { resolveMediaUrl } from '../../../core/utils/media-url';
import type {
  AdminCategory,
  AdminProduct,
  CatalogProductAssignment
} from '../../../core/models/admin.model';
import type { Category } from '../../../core/models/product.model';

const CATEGORY_LABELS: Record<Category, string> = {
  laptop: 'Laptop',
  monitor: 'Monitor',
  peripheral: 'Periférico',
  component: 'Componente'
};

@Component({
  selector: 'app-admin-product-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-white">Catálogo</h2>
          <p class="text-xs text-slate-400">
            Mostrando {{ items().length }} producto(s) · gestión mediante
            <code class="text-slate-300">/api/admin/products</code>
          </p>
        </div>
        <a
          routerLink="/admin/products/new"
          class="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          Nuevo producto
        </a>
      </div>

      <div
        class="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs text-slate-400"
      >
        La baja es lógica y reversible: el producto deja de mostrarse en el catálogo
        público y en el chat, pero conserva su registro y su galería. Un producto
        inactivo puede reactivarse o eliminarse definitivamente; esta última acción es
        irreversible y exige escribir su identificador exacto.
      </div>

      <form class="flex flex-wrap items-end gap-3" (ngSubmit)="reload()">
        <div class="min-w-[16rem] flex-1">
          <label class="mb-1 block text-xs font-medium text-slate-300" for="filter-q">
            Buscar
          </label>
          <input
            id="filter-q"
            name="q"
            [ngModel]="filterQuery"
            (ngModelChange)="onSearchChange($event)"
            maxlength="80"
            placeholder="Nombre, marca, categoría o palabra clave"
            class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-300" for="filter-category">
            Categoría
          </label>
          <select
            id="filter-category"
            name="category"
            [ngModel]="filterCategory"
            (ngModelChange)="onCategoryChange($event)"
            class="rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          >
            <option value="">Todas</option>
            <option value="laptop">Laptop</option>
            <option value="monitor">Monitor</option>
            <option value="peripheral">Periférico</option>
            <option value="component">Componente</option>
          </select>
        </div>

        <label class="flex items-center gap-2 pb-2 text-xs text-slate-300">
          <input
            type="checkbox"
            name="includeDeleted"
            [ngModel]="includeDeleted"
            (ngModelChange)="onIncludeDeletedChange($event)"
            class="h-4 w-4 rounded border-slate-700 bg-slate-950"
          />
          Mostrar eliminados
        </label>

        <button
          type="button"
          class="rounded-xl px-3 py-2 text-sm text-slate-400 transition hover:text-slate-200"
          (click)="clearFilters()"
          [disabled]="loading()"
        >
          Limpiar
        </button>
      </form>

      @if (loading() && items().length > 0) {
        <p class="text-xs text-cyan-300" aria-live="polite">Actualizando resultados…</p>
      }

      @if (loading() && items().length === 0) {
        <div class="space-y-3" aria-live="polite">
          @for (row of [1, 2, 3]; track row) {
            <div class="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"></div>
          }
          <p class="text-xs text-slate-400">Cargando productos…</p>
        </div>
      }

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

      @if (!loading() && !error() && items().length === 0) {
        <div class="rounded-2xl border border-slate-800 bg-slate-900/60 px-6 py-10 text-center">
          <p class="text-sm font-medium text-slate-200">No hay productos que coincidan.</p>
          <p class="mt-1 text-xs text-slate-500">
            Ajusta la búsqueda o los filtros, o comprueba que el catálogo tenga datos.
          </p>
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

      @if (assignmentError(); as message) {
        <div
          class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
          role="alert"
        >
          {{ message }}
        </div>
      }

      @if (items().length > 0) {
        <ul class="space-y-3">
          @for (product of items(); track product.id) {
            <li
              class="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center"
              [class.opacity-70]="product.isDeleted"
            >
              <div class="flex min-w-0 flex-1 items-center gap-4">
                @if (imageFor(product); as imageSrc) {
                  <img
                    [src]="imageSrc"
                    [alt]="product.name"
                    class="h-16 w-16 shrink-0 rounded-xl border border-slate-800 object-cover"
                    loading="lazy"
                  />
                } @else {
                  <span
                    class="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-slate-800 bg-slate-950/60 text-xs text-slate-500"
                  >
                    Sin imagen
                  </span>
                }

                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-white">
                    {{ product.name }}
                    @if (product.isDeleted) {
                      <span
                        class="ml-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-rose-200"
                      >
                        Eliminado
                      </span>
                    }
                    @if (product.purgeState === 'purging') {
                      <span
                        class="ml-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-amber-200"
                      >
                        Purga en curso
                      </span>
                    }
                    @if (product.purgeState === 'failed') {
                      <span
                        class="ml-2 rounded-full border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-orange-200"
                      >
                        Purga fallida
                      </span>
                    }
                  </p>
                  <p class="truncate text-xs text-slate-400">
                    {{ product.brand }} · {{ product.id }} · {{ categoryLabel(product.category) }}
                  </p>
                  <p class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>
                      <span class="font-semibold text-cyan-300">{{ price(product.price) }}</span>
                      · stock {{ product.stock }}
                      · v{{ product.version }}
                      · {{ product.images?.length ?? 0 }}/8 imágenes
                    </span>
                  </p>
                  <p class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span class="text-slate-500">Categoría comercial:</span>
                    <span class="font-medium text-slate-200">
                      {{ assignmentLabel(product) }}
                    </span>
                    @if (assignmentsLoading() > 0) {
                      <span class="text-[10px] uppercase tracking-wide text-slate-500">
                        cargando…
                      </span>
                    }
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2 text-xs">
                @if (categories().length > 0) {
                  <label class="flex items-center gap-1 text-[11px] text-slate-400">
                    <span class="sr-only">Categoría comercial de {{ product.name }}</span>
                    <select
                      [value]="assignmentFor(product)?.categoryId ?? ''"
                      (change)="reassignFromEvent(product, $event)"
                      [disabled]="savingAssignment() !== null"
                      class="max-w-[10rem] rounded-lg border border-slate-700 bg-slate-950/60 px-2 py-1.5 text-[11px] text-slate-200 outline-none transition focus:border-cyan-500 disabled:opacity-50"
                    >
                      @for (category of assignableCategories(product); track category.id) {
                        <option
                          [value]="category.id"
                          [selected]="category.id === (assignmentFor(product)?.categoryId ?? '')"
                        >
                          {{ category.name }}
                        </option>
                      }
                    </select>
                  </label>
                }
                <a
                  [routerLink]="['/admin/products', product.id, 'images']"
                  class="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 font-medium text-cyan-200 transition hover:bg-cyan-500/20"
                >
                  Galería
                </a>
                @if (!product.isDeleted) {
                  <a
                    [routerLink]="['/admin/products', product.id, 'edit']"
                    class="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 transition hover:border-slate-500"
                  >
                    Editar
                  </a>
                  <button
                    type="button"
                    class="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-rose-200 transition hover:bg-rose-500/20"
                    (click)="openDelete(product)"
                  >
                    Desactivar
                  </button>
                } @else {
                  <button
                    type="button"
                    class="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                    (click)="reactivate(product)"
                    [disabled]="
                      reactivating() === product.id ||
                      product.purgeState !== undefined
                    "
                  >
                    @if (reactivating() === product.id) {
                      Reactivando…
                    } @else {
                      Reactivar
                    }
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                    (click)="openPurge(product)"
                    [disabled]="product.purgeState === 'purging'"
                  >
                    Eliminar definitivamente
                  </button>
                }
              </div>
            </li>
          }
        </ul>

        @if (hasMore()) {
          <div class="flex justify-center">
            <button
              type="button"
              class="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
              (click)="loadMore()"
            >
              Cargar más
            </button>
          </div>
        }
      }

      @if (deleteTarget(); as current) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div class="w-full max-w-lg space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div class="flex items-start justify-between gap-4">
              <h3 class="text-base font-semibold text-white">
                Desactivar {{ current.name }}
              </h3>
              <button
                type="button"
                class="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-300"
                (click)="closeDelete()"
                [disabled]="deleting()"
              >
                Cerrar
              </button>
            </div>

            <p class="text-sm text-slate-300">
              Se realizará una baja lógica (versión {{ current.version }}). El producto
              dejará de aparecer en el catálogo público y en el chat; su registro y su
              galería no se borran.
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
                @if (deleting()) {
                  Eliminando…
                } @else {
                  Confirmar baja
                }
              </button>
            </div>
          </div>
        </div>
      }
      @if (purgeTarget(); as current) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div class="w-full max-w-lg space-y-4 rounded-2xl border border-rose-800/60 bg-slate-900 p-5">
            <div class="flex items-start justify-between gap-4">
              <h3 class="text-base font-semibold text-white">
                Eliminar definitivamente {{ current.name }}
              </h3>
              <button
                type="button"
                class="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-300"
                (click)="closePurge()"
                [disabled]="purging()"
              >
                Cerrar
              </button>
            </div>

            <p class="text-sm text-slate-300">
              Esta acción es irreversible: se borrará el registro del producto y sus
              archivos, salvo los que estén compartidos con otro producto. Solo se
              permite sobre productos inactivos.
            </p>

            @if (current.purgeState === 'failed') {
              <p class="rounded-xl border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-sm text-orange-100">
                La purga anterior falló. Puedes reintentarla con la versión actual
                (v{{ current.version }}).
              </p>
            }

            <label class="block text-sm text-slate-300" for="purge-confirmation">
              Escribe el identificador exacto
              <code class="ml-1 rounded bg-slate-950 px-1.5 py-0.5 font-mono text-xs text-cyan-200">{{ current.id }}</code>
              para confirmar:
            </label>
            <input
              id="purge-confirmation"
              name="purgeConfirmation"
              [ngModel]="purgeConfirmation()"
              (ngModelChange)="purgeConfirmation.set($event)"
              autocomplete="off"
              maxlength="120"
              class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 font-mono text-sm text-slate-100 outline-none transition focus:border-rose-500"
              [disabled]="purging()"
            />

            @if (purgeError(); as message) {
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
                (click)="closePurge()"
                [disabled]="purging()"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-rose-400 disabled:opacity-50"
                (click)="confirmPurge()"
                [disabled]="purging() || purgeConfirmation() !== current.id"
              >
                @if (purging()) {
                  Eliminando…
                } @else {
                  Confirmar eliminación definitiva
                }
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `
})
export class AdminProductListComponent implements OnDestroy {
  private readonly products = inject(AdminProductsService);
  private readonly categoriesService = inject(AdminCategoriesService);

  protected readonly items = signal<AdminProduct[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly hasMore = computed(() => this.nextCursor() !== null);
  protected readonly deleteTarget = signal<AdminProduct | null>(null);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly deleting = signal(false);
  protected readonly reactivating = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly purgeTarget = signal<AdminProduct | null>(null);
  protected readonly purgeConfirmation = signal('');
  protected readonly purgeError = signal<string | null>(null);
  protected readonly purging = signal(false);

  /** Asociación comercial por producto (independiente de la categoría técnica). */
  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly assignments = signal<
    ReadonlyMap<string, CatalogProductAssignment>
  >(new Map());
  protected readonly assignmentsLoading = signal(0);
  protected readonly savingAssignment = signal<string | null>(null);
  protected readonly assignmentError = signal<string | null>(null);
  private categoriesLoaded = false;

  protected filterQuery = '';
  protected filterCategory: Category | '' = '';
  protected includeDeleted = false;

  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private requestToken = 0;

  constructor() {
    void this.reload();
    void this.loadCategories();
  }

  /** Debounce: evita una petición por pulsación mientras se escribe. */
  protected onSearchChange(value: string): void {
    this.filterQuery = value;

    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
    }

    this.searchTimer = setTimeout(() => {
      this.searchTimer = null;
      void this.reload();
    }, 300);
  }

  protected onCategoryChange(value: Category | ''): void {
    this.filterCategory = value;
    void this.reload();
  }

  protected onIncludeDeletedChange(value: boolean): void {
    this.includeDeleted = value;
    void this.reload();
  }

  protected async reload(): Promise<void> {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }

    // Cada búsqueda invalida las respuestas anteriores y reinicia el cursor.
    const token = ++this.requestToken;
    this.loading.set(true);
    this.error.set(null);
    this.nextCursor.set(null);

    try {
      const response = await this.products.list({
        q: this.filterQuery,
        category: this.filterCategory === '' ? undefined : this.filterCategory,
        includeDeleted: this.includeDeleted,
        limit: 20
      });

      if (token !== this.requestToken) {
        return;
      }

      this.items.set(response.items);
      this.nextCursor.set(response.nextCursor ?? null);
      void this.refreshAssignments(response.items);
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

    const token = this.requestToken;
    this.loading.set(true);
    this.error.set(null);

    try {
      const response = await this.products.list({
        q: this.filterQuery,
        category: this.filterCategory === '' ? undefined : this.filterCategory,
        includeDeleted: this.includeDeleted,
        limit: 20,
        cursor
      });

      if (token !== this.requestToken) {
        return;
      }

      this.items.update((current) => [...current, ...response.items]);
      this.nextCursor.set(response.nextCursor ?? null);
      void this.refreshAssignments(response.items);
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

  protected clearFilters(): void {
    this.filterQuery = '';
    this.filterCategory = '';
    this.includeDeleted = false;
    void this.reload();
  }

  protected imageFor(product: AdminProduct): string | null {
    const primary = product.images?.find((image) => image.isPrimary);
    const first = primary ?? product.images?.[0];

    return resolveMediaUrl(first?.secureUrl ?? product.imageUrl);
  }

  protected price(value: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(value);
  }

  protected categoryLabel(category: Category): string {
    return CATEGORY_LABELS[category];
  }

  /** Carga todas las categorías comerciales para el selector de reasignación. */
  private async loadCategories(): Promise<void> {
    if (this.categoriesLoaded) {
      return;
    }

    try {
      const all: AdminCategory[] = [];
      let cursor: string | undefined;
      let pages = 0;

      do {
        const page = await this.categoriesService.list({
          limit: 50,
          ...(cursor !== undefined ? { cursor } : {})
        });
        all.push(...page.items);
        cursor = page.nextCursor;
        pages += 1;
      } while (cursor !== undefined && pages < 20);

      this.categories.set(all);
      this.categoriesLoaded = true;
    } catch {
      // La categoría comercial es complementaria: el catálogo sigue operativo.
    }
  }

  private async refreshAssignments(products: AdminProduct[]): Promise<void> {
    const known = this.assignments();
    const pending = [...new Set(products.map((product) => product.id))].filter(
      (id) => !known.has(id)
    );

    if (pending.length === 0) {
      return;
    }

    this.assignmentsLoading.update((count) => count + 1);

    try {
      for (let index = 0; index < pending.length; index += 100) {
        const chunk = pending.slice(index, index + 100);
        const response = await this.categoriesService.assignments(chunk);

        this.assignments.update((current) => {
          const next = new Map(current);

          for (const item of response.items) {
            next.set(item.productId, item);
          }

          return next;
        });
      }
    } catch {
      // Se muestra «—»; el producto sigue siendo administrable.
    } finally {
      this.assignmentsLoading.update((count) => Math.max(0, count - 1));
    }
  }

  protected assignmentFor(product: AdminProduct): CatalogProductAssignment | null {
    return this.assignments().get(product.id) ?? null;
  }

  protected assignmentLabel(product: AdminProduct): string {
    return this.assignmentFor(product)?.categoryName ?? '—';
  }

  /** Categorías activas más la actual si está desactivada. */
  protected assignableCategories(product: AdminProduct): AdminCategory[] {
    const current = this.assignmentFor(product);

    return this.categories().filter(
      (category) => category.isActive || category.id === current?.categoryId
    );
  }

  /**
   * Reasigna solo la asociación comercial. No envía ningún cambio al producto,
   * por lo que precio, stock, imágenes, especificaciones y garantía quedan
   * intactos.
   */
  protected async reassignFromEvent(
    product: AdminProduct,
    event: Event
  ): Promise<void> {
    const select = event.target as HTMLSelectElement;
    await this.reassign(product, select.value);

    // Si la operación falló o se ignoró, el selector vuelve a la categoría real.
    select.value = this.assignmentFor(product)?.categoryId ?? '';
  }

  protected async reassign(
    product: AdminProduct,
    categoryId: string
  ): Promise<void> {
    if (this.savingAssignment() !== null || categoryId.length === 0) {
      return;
    }

    if (this.assignmentFor(product)?.categoryId === categoryId) {
      return;
    }

    this.savingAssignment.set(product.id);
    this.assignmentError.set(null);

    try {
      const assignment = await this.categoriesService.assign(
        categoryId,
        product.id
      );

      this.assignments.update((current) => {
        const next = new Map(current);
        next.set(product.id, assignment);
        return next;
      });
    } catch (error) {
      this.assignmentError.set(describeHttpError(error));
    } finally {
      this.savingAssignment.set(null);
    }
  }

  protected openDelete(product: AdminProduct): void {
    this.deleteError.set(null);
    this.deleteTarget.set(product);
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
      await this.products.remove(target.id, target.version);
      this.deleteTarget.set(null);
      await this.reload();
    } catch (error) {
      this.deleteError.set(describeHttpError(error));
    } finally {
      this.deleting.set(false);
    }
  }

  protected async reactivate(product: AdminProduct): Promise<void> {
    if (this.reactivating() !== null) {
      return;
    }

    this.reactivating.set(product.id);
    this.actionError.set(null);

    try {
      await this.products.reactivate(product.id, product.version);
      await this.reload();
    } catch (error) {
      this.actionError.set(describeHttpError(error));
    } finally {
      this.reactivating.set(null);
    }
  }

  protected openPurge(product: AdminProduct): void {
    this.purgeConfirmation.set('');
    this.purgeError.set(null);
    this.purgeTarget.set(product);
  }

  protected closePurge(): void {
    if (this.purging()) {
      return;
    }

    this.purgeTarget.set(null);
    this.purgeConfirmation.set('');
    this.purgeError.set(null);
  }

  protected async confirmPurge(): Promise<void> {
    const target = this.purgeTarget();

    if (target === null || this.purging()) {
      return;
    }

    if (this.purgeConfirmation() !== target.id) {
      this.purgeError.set(
        'La confirmación debe coincidir exactamente con el identificador del producto.'
      );
      return;
    }

    this.purging.set(true);
    this.purgeError.set(null);

    try {
      await this.products.permanentDelete(
        target.id,
        target.version,
        this.purgeConfirmation()
      );
      this.purgeTarget.set(null);
      this.purgeConfirmation.set('');
      await this.reload();
    } catch (error) {
      this.purgeError.set(describeHttpError(error));

      // La purga fallida incrementa la versión. Refrescamos el objetivo para
      // que el reintento use la versión actual en lugar de una obsoleta.
      try {
        this.purgeTarget.set(await this.products.getById(target.id));
      } catch {
        // Si la fila ya no existe, se conserva el mensaje original.
      }
    } finally {
      this.purging.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeDelete();
    this.closePurge();
  }

  ngOnDestroy(): void {
    if (this.searchTimer !== null) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }
  }
}
