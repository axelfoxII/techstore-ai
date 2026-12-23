import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import type { Product, ProductImageView } from '../../core/models/product.model';
import { resolveMediaUrl } from '../../core/utils/media-url';
import {
  CATEGORY_LABELS,
  formatWarranty,
  specEntries
} from '../../core/utils/spec-format';
import { DEFAULT_PRODUCT_IMAGE } from '../catalog/product-card.component';

@Component({
  selector: 'app-product-detail-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      (click)="onBackdrop($event)"
    >
      <div
        class="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
      >
        <div class="flex items-start justify-between gap-4 border-b border-slate-800 p-5">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              {{ categoryLabel() }}
            </p>
            <h2 id="product-detail-title" class="mt-1 text-xl font-bold text-white">
              {{ product().name }}
            </h2>
            <p class="text-sm text-slate-400">{{ product().brand }}</p>
          </div>

          <button
            #closeButton
            type="button"
            class="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 transition hover:border-rose-400 hover:text-rose-200"
            aria-label="Cerrar detalle del producto"
            (click)="closed.emit()"
          >
            Cerrar
          </button>
        </div>

        <div class="grid gap-5 p-5 sm:grid-cols-2">
          <div class="space-y-3">
            <div class="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60">
              <img
                [src]="mainImageSrc()"
                [alt]="product().name"
                class="aspect-[4/3] w-full object-cover"
                (error)="onMainImageError()"
              />
            </div>

            @if (images().length > 1) {
              <div class="flex flex-wrap gap-2">
                @for (image of images(); track image.imageId; let index = $index) {
                  <button
                    type="button"
                    class="h-14 w-14 overflow-hidden rounded-lg border-2 transition"
                    [class.border-cyan-400]="index === selectedIndex()"
                    [class.border-slate-700]="index !== selectedIndex()"
                    [attr.aria-label]="'Ver imagen ' + (index + 1)"
                    (click)="selectImage(index)"
                  >
                    <img
                      [src]="thumbnailSrc(image)"
                      [alt]="product().name + ' — imagen ' + (index + 1)"
                      class="h-full w-full object-cover"
                      (error)="onThumbnailError(image.imageId)"
                    />
                  </button>
                }
              </div>
            }
          </div>

          <div class="space-y-4">
            <div class="flex flex-wrap items-center gap-3">
              <p class="text-2xl font-bold text-cyan-300">{{ formattedPrice() }}</p>
              @if (product().inStock) {
                <span
                  class="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300"
                >
                  Disponible · {{ product().stock }} en stock
                </span>
              } @else {
                <span
                  class="rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300"
                >
                  Agotado
                </span>
              }
            </div>

            @if (product().description) {
              <p class="text-sm leading-relaxed text-slate-300">
                {{ product().description }}
              </p>
            }

            <div>
              <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Especificaciones
              </h3>
              <dl class="mt-2 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                @for (entry of entries(); track entry.key) {
                  <div>
                    <dt class="text-slate-500">{{ entry.label }}</dt>
                    <dd class="font-medium text-slate-200">{{ entry.value }}</dd>
                  </div>
                }
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class ProductDetailModalComponent implements AfterViewInit {
  readonly product = input.required<Product>();
  readonly closed = output<void>();

  private readonly closeButton =
    viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  private readonly imageFailed = signal(false);
  private readonly failedThumbnails = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedIndex = signal(0);

  readonly categoryLabel = computed(
    () => CATEGORY_LABELS[this.product().category] ?? this.product().category
  );

  readonly formattedPrice = computed(() =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: this.product().currency,
      maximumFractionDigits: 0
    }).format(this.product().price)
  );

  /** Imagen principal primero y el resto por posición. */
  readonly images = computed<ProductImageView[]>(() => {
    const source = this.product().images ?? [];
    return [...source].sort(
      (left, right) =>
        Number(right.isPrimary) - Number(left.isPrimary) ||
        left.position - right.position
    );
  });

  readonly entries = computed(() => {
    const entries = specEntries(this.product().specs);
    const warranty = this.product().warranty;

    return warranty === undefined
      ? entries
      : [
          ...entries,
          {
            key: 'warranty',
            label: 'Garantía',
            value: formatWarranty(warranty)
          }
        ];
  });

  readonly mainImageSrc = computed(() => {
    if (this.imageFailed()) {
      return DEFAULT_PRODUCT_IMAGE;
    }

    const selected = this.images()[this.selectedIndex()];
    const resolved = resolveMediaUrl(selected?.secureUrl ?? this.product().imageUrl);

    return resolved ?? DEFAULT_PRODUCT_IMAGE;
  });

  ngAfterViewInit(): void {
    this.closeButton()?.nativeElement.focus();
  }

  protected selectImage(index: number): void {
    this.selectedIndex.set(index);
    this.imageFailed.set(false);
  }

  protected thumbnailSrc(image: ProductImageView): string {
    if (this.failedThumbnails().has(image.imageId)) {
      return DEFAULT_PRODUCT_IMAGE;
    }

    return resolveMediaUrl(image.secureUrl) ?? DEFAULT_PRODUCT_IMAGE;
  }

  protected onMainImageError(): void {
    if (!this.imageFailed()) {
      this.imageFailed.set(true);
    }
  }

  protected onThumbnailError(imageId: string): void {
    if (this.failedThumbnails().has(imageId)) {
      return;
    }

    this.failedThumbnails.update((current) => new Set([...current, imageId]));
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closed.emit();
  }
}
