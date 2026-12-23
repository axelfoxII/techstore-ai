import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal
} from '@angular/core';
import type { Product } from '../../core/models/product.model';
import { resolveMediaUrl } from '../../core/utils/media-url';
import {
  CATEGORY_LABELS,
  specEntries
} from '../../core/utils/spec-format';

export const DEFAULT_PRODUCT_IMAGE = '/images/product-placeholder.svg';

@Component({
  selector: 'app-product-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 transition hover:border-cyan-500/50"
    >
      <div class="relative aspect-[16/10] bg-slate-950/60">
        <img
          [src]="imageSrc()"
          [alt]="product().name"
          class="h-full w-full object-cover"
          loading="lazy"
          (error)="onImageError()"
        />

        @if (product().inStock) {
          <span
            class="absolute right-3 top-3 shrink-0 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-200 backdrop-blur"
          >
            Disponible
          </span>
        } @else {
          <span
            class="absolute right-3 top-3 shrink-0 rounded-full border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200 backdrop-blur"
          >
            Agotado
          </span>
        }
      </div>

      <div class="flex flex-1 flex-col p-5">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
          {{ categoryLabel() }}
        </p>
        <h3 class="mt-1 text-lg font-semibold leading-tight text-white">
          {{ product().name }}
        </h3>
        <p class="text-sm text-slate-400">{{ product().brand }}</p>

        <p class="mt-3 text-2xl font-bold text-cyan-300">
          {{ formattedPrice() }}
        </p>

        <dl class="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          @for (entry of entries(); track entry.key) {
            <div>
              <dt class="text-slate-500">{{ entry.label }}</dt>
              <dd class="font-medium text-slate-200">{{ entry.value }}</dd>
            </div>
          }
        </dl>

        @if (product().description) {
          <p class="mt-4 line-clamp-3 text-xs leading-relaxed text-slate-400">
            {{ product().description }}
          </p>
        }

        <button
          type="button"
          class="mt-4 w-full rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          (click)="view.emit(product())"
        >
          Ver producto
        </button>
      </div>
    </article>
  `
})
export class ProductCardComponent {
  readonly product = input.required<Product>();
  readonly view = output<Product>();

  private readonly imageFailed = signal(false);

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

  readonly entries = computed(() => specEntries(this.product().specs, 4));

  readonly imageSrc = computed(() => {
    if (this.imageFailed()) {
      return DEFAULT_PRODUCT_IMAGE;
    }

    const images = this.product().images ?? [];
    const primary = images.find((image) => image.isPrimary) ?? images[0];
    const resolved = resolveMediaUrl(primary?.secureUrl ?? this.product().imageUrl);

    return resolved ?? DEFAULT_PRODUCT_IMAGE;
  });

  protected onImageError(): void {
    if (!this.imageFailed()) {
      this.imageFailed.set(true);
    }
  }
}
