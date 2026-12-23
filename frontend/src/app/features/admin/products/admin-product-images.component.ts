import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  input,
  OnInit,
  output,
  signal
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminProductImagesService } from '../../../core/services/admin-product-images.service';
import { AdminProductsService } from '../../../core/services/admin-products.service';
import { describeFileResult, describeHttpError } from '../../../core/utils/api-error';
import { resolveMediaUrl } from '../../../core/utils/media-url';
import type { AdminProduct, AdminProductImage } from '../../../core/models/admin.model';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 8;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

type Notice = { tone: 'ok' | 'warn' | 'error'; text: string };

@Component({
  selector: 'app-admin-product-images',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <a
            routerLink="/admin/products"
            class="text-xs text-cyan-400 transition hover:text-cyan-300"
          >
            ← Volver al catálogo
          </a>
          <h2 class="mt-1 text-lg font-semibold text-white">
            Galería de {{ product()?.name ?? productId() }}
          </h2>
          <p class="text-xs text-slate-400">
            {{ product()?.id ?? productId() }} · {{ images().length }}/{{ maxImages }} imágenes
          </p>
        </div>

        @if (product(); as item) {
          <p class="text-sm font-semibold text-cyan-300">{{ price(item.price) }}</p>
        }
      </div>

      @if (loading()) {
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          @for (slot of [1, 2, 3, 4]; track slot) {
            <div class="h-40 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"></div>
          }
        </div>
      } @else if (loadError(); as message) {
        <div
          class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          <p>{{ message }}</p>
          <button
            type="button"
            class="mt-2 rounded-lg border border-rose-400/50 px-3 py-1.5 text-xs font-medium text-rose-100"
            (click)="reload()"
          >
            Reintentar
          </button>
        </div>
      } @else {
        @if (readOnly()) {
          <div
            class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
            role="status"
          >
            Este producto tiene una eliminación definitiva en curso o fallida: la
            galería está bloqueada para evitar cambios mientras se resuelve la purga.
          </div>
        } @else if (inactive()) {
          <div
            class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
            role="status"
          >
            Producto inactivo: no aparece en el catálogo público ni en el chat, pero su
            galería sigue siendo editable para corregirla antes de reactivarlo.
          </div>
        }

        @if (notice(); as current) {
          <div
            class="rounded-xl border px-4 py-3 text-sm"
            [class]="noticeClasses(current.tone)"
            role="status"
          >
            {{ current.text }}
          </div>
        }

        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          @for (image of images(); track image.imageId) {
            <article class="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
              <div class="relative aspect-video bg-slate-950/60">
                @if (imageUrl(image); as src) {
                  <img
                    [src]="src"
                    [alt]="product()?.name ?? image.imageId"
                    class="h-full w-full object-cover"
                    loading="lazy"
                  />
                } @else {
                  <span class="grid h-full place-items-center text-xs text-slate-500">
                    Sin URL de imagen
                  </span>
                }

                @if (image.isPrimary) {
                  <span
                    class="absolute left-2 top-2 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200"
                  >
                    Principal
                  </span>
                }
              </div>

              <div class="space-y-2 p-3">
                <p class="truncate text-[11px] text-slate-400" [title]="image.imageId">
                  {{ image.imageId }}
                </p>
                <p class="text-[11px] text-slate-500">
                  posición {{ image.position }}
                  @if (image.width && image.height) {
                    · {{ image.width }}×{{ image.height }}
                  }
                </p>

                <div class="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                    [disabled]="readOnly() || image.isPrimary || actionPending() !== null"
                    (click)="makePrimary(image)"
                  >
                    Hacer principal
                  </button>
                  <label
                    class="cursor-pointer rounded-lg border border-slate-700 px-2.5 py-1 text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
                    [class.pointer-events-none]="readOnly() || actionPending() !== null"
                    [class.opacity-40]="readOnly() || actionPending() !== null"
                  >
                    Reemplazar
                    <input
                      type="file"
                      class="hidden"
                      accept="image/jpeg,image/png,image/webp"
                      [disabled]="readOnly() || actionPending() !== null"
                      (change)="onReplaceChange($event, image)"
                    />
                  </label>
                  <button
                    type="button"
                    class="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    [disabled]="readOnly() || actionPending() !== null"
                    (click)="askRemove(image)"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </article>
          }

          @if (images().length === 0) {
            <div
              class="col-span-full rounded-2xl border border-slate-800 bg-slate-900/60 px-6 py-10 text-center"
            >
              <p class="text-sm text-slate-300">Este producto no tiene imágenes.</p>
              <p class="mt-1 text-xs text-slate-500">
                Sube la primera imagen para crear la galería.
              </p>
            </div>
          }
        </div>

        @if (!readOnly()) {
        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 class="text-sm font-semibold text-white">Añadir imagen</h3>
          <p class="mt-1 text-xs text-slate-400">
            JPG, PNG o WebP · máximo 5 MB · máximo {{ maxImages }} imágenes por producto.
            El backend valida el contenido real del archivo, no solo la extensión.
            Las cargas usan Cloudinary cuando el backend tiene credenciales configuradas.
          </p>

          <div class="mt-4 flex flex-wrap items-center gap-3">
            <input
              #fileInput
              type="file"
              accept="image/jpeg,image/png,image/webp"
              class="block w-full max-w-sm text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700"
              [disabled]="uploading() || images().length >= maxImages"
              (change)="onFileChange($event)"
            />
            <button
              type="button"
              class="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
              [disabled]="uploading() || selectedFile() === null || images().length >= maxImages"
              (click)="upload(fileInput)"
            >
              {{ uploading() ? 'Subiendo…' : 'Subir imagen' }}
            </button>
          </div>

          @if (selectedFile(); as file) {
            <p class="mt-2 text-xs text-slate-400">
              Seleccionado: {{ file.name }} ({{ kilobytes(file.size) }} KB)
            </p>
          }

          @if (fileError(); as message) {
            <p class="mt-2 text-xs text-rose-300">{{ message }}</p>
          }

          @if (uploadError(); as message) {
            <div
              class="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              role="alert"
            >
              {{ message }}
            </div>
          }
        </div>
        }
      }

      @if (pendingRemoval(); as image) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div class="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h3 class="text-base font-semibold text-white">Confirmar eliminación</h3>
            <p class="text-sm text-slate-300">
              ¿Eliminar la imagen <span class="font-mono text-xs">{{ image.imageId }}</span> de la
              galería? La retirada de la galería y el borrado físico del archivo se
              informan por separado.
            </p>

            <div class="flex justify-end gap-2 text-sm">
              <button
                type="button"
                class="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200"
                (click)="pendingRemoval.set(null)"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="rounded-lg bg-rose-500 px-3 py-1.5 font-semibold text-slate-950 transition hover:bg-rose-400 disabled:opacity-50"
                [disabled]="actionPending() !== null"
                (click)="confirmRemove(image)"
              >
                {{ actionPending() !== null ? 'Eliminando…' : 'Eliminar' }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (pendingReplacement(); as pending) {
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div class="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h3 class="text-base font-semibold text-white">Confirmar reemplazo</h3>
            <p class="text-sm text-slate-300">
              ¿Reemplazar la imagen
              <span class="font-mono text-xs">{{ pending.image.imageId }}</span> por
              <span class="font-mono text-xs">{{ pending.file.name }}</span>? La nueva
              imagen conservará la posición y, si era principal, seguirá siéndolo.
            </p>

            <div class="flex justify-end gap-2 text-sm">
              <button
                type="button"
                class="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200"
                (click)="pendingReplacement.set(null)"
              >
                Cancelar
              </button>
              <button
                type="button"
                class="rounded-lg bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
                [disabled]="actionPending() !== null"
                (click)="confirmReplace()"
              >
                {{ actionPending() !== null ? 'Reemplazando…' : 'Reemplazar' }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `
})
export class AdminProductImagesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly products = inject(AdminProductsService);
  private readonly gallery = inject(AdminProductImagesService);

  /** Permite reutilizar la galería dentro del formulario de edición. */
  readonly productIdInput = input<string | undefined>(undefined, {
    alias: 'productId'
  });
  readonly galleryChanged = output<void>();

  protected readonly productId = computed(
    () => this.productIdInput() ?? this.route.snapshot.paramMap.get('id') ?? ''
  );
  protected readonly maxImages = MAX_IMAGES;

  protected readonly product = signal<AdminProduct | null>(null);
  protected readonly inactive = computed(() => this.product()?.isDeleted === true);
  /** La galería solo se bloquea durante una purga en curso o fallida. */
  protected readonly readOnly = computed(
    () => this.product()?.purgeState !== undefined
  );
  protected readonly images = signal<AdminProductImage[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly notice = signal<Notice | null>(null);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly fileError = signal<string | null>(null);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly actionPending = signal<string | null>(null);
  protected readonly pendingRemoval = signal<AdminProductImage | null>(null);
  protected readonly pendingReplacement = signal<{
    image: AdminProductImage;
    file: File;
  } | null>(null);

  ngOnInit(): void {
    void this.reload();
  }

  @HostListener('document:keydown.escape')
  protected closeConfirmation(): void {
    this.pendingRemoval.set(null);
    this.pendingReplacement.set(null);
  }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);

    try {
      const [product, gallery] = await Promise.all([
        this.products.getById(this.productId()),
        this.gallery.list(this.productId())
      ]);

      this.product.set(product);
      this.images.set(gallery.images);
    } catch (error) {
      this.loadError.set(describeHttpError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected imageUrl(image: AdminProductImage): string | null {
    return resolveMediaUrl(image.secureUrl);
  }

  protected price(value: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(value);
  }

  protected kilobytes(bytes: number): number {
    return Math.round(bytes / 1024);
  }

  protected onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.uploadError.set(null);
    this.fileError.set(null);
    this.selectedFile.set(null);

    if (file === null) {
      return;
    }

    const error = this.fileValidationError(file);

    if (error !== null) {
      this.fileError.set(error);
      input.value = '';
      return;
    }

    this.selectedFile.set(file);
  }

  protected onReplaceChange(event: Event, image: AdminProductImage): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.uploadError.set(null);
    this.fileError.set(null);
    this.notice.set(null);

    if (file === null) {
      return;
    }

    const error = this.fileValidationError(file);

    if (error !== null) {
      this.fileError.set(error);
      input.value = '';
      return;
    }

    this.pendingReplacement.set({ image, file });
    input.value = '';
  }

  private fileValidationError(file: File): string | null {
    if (!ALLOWED_MIME.includes(file.type)) {
      return 'Formato no permitido. Usa JPG, PNG o WebP.';
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return 'La imagen supera el límite de 5 MB.';
    }

    return null;
  }

  protected async upload(input: HTMLInputElement): Promise<void> {
    const file = this.selectedFile();

    if (file === null || this.uploading() || this.readOnly()) {
      return;
    }

    this.uploading.set(true);
    this.uploadError.set(null);
    this.notice.set(null);

    try {
      const response = await this.gallery.upload(this.productId(), file);

      this.images.set(response.images);
      this.selectedFile.set(null);
      input.value = '';
      this.notice.set({ tone: 'ok', text: 'Imagen añadida a la galería.' });
      this.galleryChanged.emit();
    } catch (error) {
      // El error se muestra sin perder las imágenes ni el estado del formulario.
      this.uploadError.set(describeHttpError(error));
    } finally {
      this.uploading.set(false);
    }
  }

  protected async confirmReplace(): Promise<void> {
    const pending = this.pendingReplacement();

    if (pending === null || this.actionPending() !== null || this.readOnly()) {
      return;
    }

    this.actionPending.set(pending.image.imageId);
    this.notice.set(null);

    try {
      const response = await this.gallery.replace(
        this.productId(),
        pending.image.imageId,
        pending.file
      );

      this.images.set(response.images);
      this.pendingReplacement.set(null);
      this.notice.set({ tone: 'ok', text: 'Imagen reemplazada correctamente.' });
      this.galleryChanged.emit();
    } catch (error) {
      this.pendingReplacement.set(null);
      this.notice.set({ tone: 'error', text: describeHttpError(error) });
    } finally {
      this.actionPending.set(null);
    }
  }

  protected async makePrimary(image: AdminProductImage): Promise<void> {
    if (
      this.actionPending() !== null ||
      image.isPrimary ||
      this.readOnly()
    ) {
      return;
    }

    this.actionPending.set(image.imageId);
    this.notice.set(null);

    try {
      const response = await this.gallery.setPrimary(this.productId(), image.imageId);

      this.images.set(response.images);
      this.notice.set({ tone: 'ok', text: 'Imagen principal actualizada.' });
      this.galleryChanged.emit();
    } catch (error) {
      this.notice.set({ tone: 'error', text: describeHttpError(error) });
    } finally {
      this.actionPending.set(null);
    }
  }

  protected askRemove(image: AdminProductImage): void {
    this.pendingRemoval.set(image);
  }

  protected async confirmRemove(image: AdminProductImage): Promise<void> {
    if (this.actionPending() !== null || this.readOnly()) {
      return;
    }

    this.actionPending.set(image.imageId);
    this.notice.set(null);

    try {
      const response = await this.gallery.remove(this.productId(), image.imageId);

      this.images.set(response.images);
      this.pendingRemoval.set(null);

      const tone: Notice['tone'] =
        response.file.status === 'delete-failed'
          ? 'error'
          : response.file.status === 'preserved'
            ? 'warn'
            : 'ok';

      this.notice.set({ tone, text: describeFileResult(response.file) });
      this.galleryChanged.emit();
    } catch (error) {
      this.pendingRemoval.set(null);
      this.notice.set({ tone: 'error', text: describeHttpError(error) });
    } finally {
      this.actionPending.set(null);
    }
  }

  protected noticeClasses(tone: Notice['tone']): string {
    switch (tone) {
      case 'ok':
        return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200';
      case 'warn':
        return 'border-amber-500/40 bg-amber-500/10 text-amber-100';
      case 'error':
        return 'border-rose-500/40 bg-rose-500/10 text-rose-200';
      default:
        return 'border-slate-700 bg-slate-900 text-slate-200';
    }
  }
}
