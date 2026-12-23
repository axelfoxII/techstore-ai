import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { AdminProductsService } from '../../../core/services/admin-products.service';
import { AdminProductImagesService } from '../../../core/services/admin-product-images.service';
import { AdminCategoriesService } from '../../../core/services/admin-categories.service';
import { describeHttpError } from '../../../core/utils/api-error';
import {
  ProductDraftStore,
  type ProductDraft,
  type ProductDraftForm
} from '../../../core/utils/product-draft';
import type {
  AdminCategory,
  AdminProduct,
  AdminProductCreateInput,
  AdminProductUpdateInput
} from '../../../core/models/admin.model';
import type {
  Category,
  ProductWarranty,
  SpecValue,
  WarrantyUnit
} from '../../../core/models/product.model';
import {
  assembleSpecsFromForm,
  categoryLabel,
  defaultSpecValue,
  parseDraftSpecs,
  specFieldsFor,
  specValueForControl,
  type SpecControlValue,
  type SpecField
} from '../../../core/models/product-specs';
import { AdminProductImagesComponent } from './admin-product-images.component';


const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 8;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const DRAFT_DEBOUNCE_MS = 400;

/** Réplica de la validación de `keywords` del esquema del backend. */
function keywordsValidator(control: AbstractControl<string>): ValidationErrors | null {
  const parts = control.value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length < 3 || parts.length > 10) {
    return { keywordsCount: true };
  }

  if (parts.some((part) => part.length < 2 || part.length > 40)) {
    return { keywordsLength: true };
  }

  return null;
}

function integerValidator(control: AbstractControl<string | number | null>): ValidationErrors | null {
  const value = control.value;

  if (value === null || value === undefined) {
    return null;
  }

  const normalized = typeof value === 'string' ? value.trim() : value;

  if (normalized === '') {
    return null;
  }

  const numeric = typeof normalized === 'number' ? normalized : Number(normalized);

  return Number.isFinite(numeric) && Number.isInteger(numeric)
    ? null
    : { integer: true };
}

/** Las especificaciones se editan como campos estructurados por categoría. */
function nonEmptyArrayValidator(control: AbstractControl<string[] | null>): ValidationErrors | null {
  return Array.isArray(control.value) && control.value.length > 0
    ? null
    : { required: true };
}

function specFieldValidators(field: SpecField) {
  const validators = [];

  if (field.required && field.type !== 'boolean') {
    validators.push(
      field.type === 'multiselect'
        ? nonEmptyArrayValidator
        : Validators.required
    );
  }

  switch (field.type) {
    case 'text':
      if (field.minLength !== undefined) {
        validators.push(Validators.minLength(field.minLength));
      }

      if (field.maxLength !== undefined) {
        validators.push(Validators.maxLength(field.maxLength));
      }

      if (field.pattern !== undefined) {
        validators.push(Validators.pattern(field.pattern));
      }
      break;
    case 'number':
    case 'integer':
      if (field.type === 'integer') {
        validators.push(integerValidator);
      }

      if (field.min !== undefined) {
        validators.push(Validators.min(field.min));
      }

      if (field.max !== undefined) {
        validators.push(Validators.max(field.max));
      }
      break;
    default:
      break;
  }

  return validators;
}

function parseKeywords(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

interface SelectedImage {
  file: File;
  previewUrl: string;
}

@Component({
  selector: 'app-admin-product-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AdminProductImagesComponent],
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
            {{ isEdit() ? 'Editar producto' : 'Nuevo producto' }}
          </h2>
          <p class="text-xs text-slate-400">
            Validación local alineada con el esquema real del backend.
          </p>
        </div>
      </div>

      @if (loading()) {
        <p class="text-sm text-slate-400">Cargando datos del producto…</p>
      } @else if (loadError(); as message) {
        <div
          class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          {{ message }}
        </div>
      }

      @if (draftMessage(); as message) {
        <div
          class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
          role="status"
        >
          <p>{{ message }}</p>
          <div class="mt-2 flex flex-wrap gap-2 text-xs">
            @if (draftConflict(); as draft) {
              <button
                type="button"
                class="rounded-lg border border-amber-400/50 px-3 py-1.5 font-medium text-amber-50 transition hover:bg-amber-500/20"
                (click)="applyDraft(draft)"
              >
                Usar borrador
              </button>
            }
            @if (hasDraft()) {
              <button
                type="button"
                class="rounded-lg border border-slate-600 px-3 py-1.5 text-slate-200 transition hover:border-slate-400"
                (click)="discardDraft()"
              >
                Descartar borrador
              </button>
            }
          </div>
        </div>
      }

      @if (versionConflict()) {
        <div
          class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
          role="alert"
        >
          <p>
            El producto cambió en el servidor. Tus datos siguen aquí: recarga la
            versión y vuelve a guardar para no pisar cambios ajenos.
          </p>
          <button
            type="button"
            class="mt-2 rounded-lg border border-amber-400/50 px-3 py-1.5 text-xs font-medium text-amber-50 transition hover:bg-amber-500/20"
            (click)="refreshVersion()"
          >
            Recargar versión del servidor
          </button>
        </div>
      }

      @if (submitError(); as message) {
        <div
          class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          {{ message }}
        </div>
      }

      @if (success(); as message) {
        <div
          class="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
          role="status"
        >
          {{ message }}
        </div>
      }

      @if (createdProduct(); as createdId) {
        <div
          class="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100"
          role="status"
        >
          El producto <span class="font-mono text-xs">{{ createdId }}</span> ya existe.
          <a
            [routerLink]="['/admin/products', createdId, 'images']"
            class="ml-1 underline transition hover:text-cyan-50"
          >
            Abrir su galería
          </a>
          para reintentar las imágenes que hayan fallado.
        </div>
      }

      <form class="space-y-5" [formGroup]="form" (ngSubmit)="submit()">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
              <label class="mb-1 block text-xs font-medium text-slate-300">
    Identificador
  </label>

            
             @if (isEdit()) {
    <p class="rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 font-mono text-sm text-slate-300">
      {{ product()?.id ?? 'Cargando…' }}
    </p>
    <p class="mt-1 text-xs text-slate-500">
      El identificador no se puede modificar.
    </p>
  } @else {
    <p class="rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-400">
      Se generará automáticamente al guardar.
    </p>
  }
          </div>

          <div class="space-y-3">
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-300" for="p-category">
                {{ isEdit() ? 'Tipo técnico' : 'Categoría' }}
              </label>
              <select
                id="p-category"
                formControlName="category"
                (change)="onCategoryChanged()"
                class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:opacity-60"
              >
                <option value="laptop">Laptop</option>
                <option value="monitor">Monitor</option>
                <option value="peripheral">Periférico</option>
                <option value="component">Componente</option>
              </select>
              @if (isEdit()) {
                <p class="mt-1 text-xs text-slate-500">
                  El tipo técnico no se modifica: el identificador lo codifica.
                </p>
              }
            </div>

            <div>
              <label
                class="mb-1 block text-xs font-medium text-slate-300"
                for="p-commercial-category"
              >
                Categoría comercial
              </label>
              <select
                id="p-commercial-category"
                [value]="commercialCategoryId()"
                (change)="changeCommercialCategory($event)"
                [disabled]="commercialLoading() || commercialSaving()"
                class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:opacity-60"
              >
                @if (commercialLoading() && commercialCategories().length === 0) {
                  <option value="">Cargando…</option>
                }
                @for (category of commercialOptions(); track category.id) {
                  <option
                    [value]="category.id"
                    [selected]="category.id === commercialCategoryId()"
                  >
                    {{ category.name }}
                  </option>
                }
              </select>
              @if (commercialError()) {
                <p class="mt-1 text-xs text-rose-300" role="alert">
                  {{ commercialError() }}
                </p>
              }
              @if (commercialSaved()) {
                <p class="mt-1 text-xs text-emerald-300" role="status">
                  {{ commercialSaved() }}
                </p>
              }
              <p class="mt-1 text-xs text-slate-500">
                @if (isEdit()) {
                  Solo cambia la categoría comercial; el producto conserva el resto
                  de sus datos.
                } @else {
                  Se asignará al crear el producto.
                }
              </p>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-300" for="p-name">
              Nombre
            </label>
            <input
              id="p-name"
              formControlName="name"
              class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
            @if (showError('name')) {
              <p class="mt-1 text-xs text-rose-300">Entre 3 y 80 caracteres.</p>
            }
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-300" for="p-brand">
              Marca
            </label>
            <input
              id="p-brand"
              formControlName="brand"
              class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
            @if (showError('brand')) {
              <p class="mt-1 text-xs text-rose-300">Entre 2 y 40 caracteres.</p>
            }
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-300" for="p-price">
              Precio (USD)
            </label>
            <input
              id="p-price"
              type="number"
              min="0.01"
              max="100000"
              step="0.01"
              formControlName="price"
              class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
            @if (showError('price')) {
              <p class="mt-1 text-xs text-rose-300">Precio mayor que 0 y máximo 100000.</p>
            }
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-300" for="p-stock">
              Stock
            </label>
            <input
              id="p-stock"
              type="number"
              min="0"
              max="100000"
              step="1"
              formControlName="stock"
              class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
            @if (showError('stock')) {
              <p class="mt-1 text-xs text-rose-300">
                Entero entre 0 y 100000.
              </p>
            }
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <label class="flex items-center gap-2 text-sm font-medium text-slate-200">
            <input
              id="p-warranty-enabled"
              type="checkbox"
              formControlName="warrantyEnabled"
              (change)="onWarrantyChanged()"
              class="h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500"
            />
            Garantía
          </label>
          <div class="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                class="mb-1 block text-xs font-medium text-slate-300"
                for="p-warranty-duration"
              >
                Duración
              </label>
              <input
                id="p-warranty-duration"
                type="number"
                min="1"
                step="1"
                formControlName="warrantyDuration"
                class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:opacity-60"
              />
              @if (showError('warrantyDuration')) {
                <p class="mt-1 text-xs text-rose-300">
                  Introduce una duración numérica positiva.
                </p>
              }
            </div>
            <div>
              <label
                class="mb-1 block text-xs font-medium text-slate-300"
                for="p-warranty-unit"
              >
                Unidad
              </label>
              <select
                id="p-warranty-unit"
                formControlName="warrantyUnit"
                class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500 disabled:opacity-60"
              >
                <option value="months">Meses</option>
                <option value="years">Años</option>
              </select>
            </div>
          </div>
          <p class="mt-2 text-xs text-slate-500">
            La duración solo se guarda cuando la garantía está marcada.
          </p>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-300" for="p-description">
            Descripción
          </label>
          <textarea
            id="p-description"
            rows="3"
            formControlName="description"
            class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          ></textarea>
          @if (showError('description')) {
            <p class="mt-1 text-xs text-rose-300">Entre 20 y 300 caracteres.</p>
          }
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-300" for="p-keywords">
            Palabras clave
          </label>
          <input
            id="p-keywords"
            formControlName="keywords"
            placeholder="laptop, ryzen, 16 gb"
            class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          />
          <p class="mt-1 text-xs text-slate-500">
            Separadas por comas · entre 3 y 10 · cada una de 2 a 40 caracteres.
          </p>
          @if (showError('keywords')) {
            <p class="mt-1 text-xs text-rose-300">
              Revisa la cantidad y la longitud de las palabras clave.
            </p>
          }
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-300" for="p-image-url">
            URL de imagen heredada (opcional)
          </label>
          <input
            id="p-image-url"
            formControlName="imageUrl"
            class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
          />
          <p class="mt-1 text-xs text-slate-500">
            Para imágenes nuevas usa el selector de archivos; esta URL se conserva
            por compatibilidad con el catálogo anterior.
          </p>
        </div>

        @if (!isEdit()) {
          <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h3 class="text-sm font-semibold text-white">Imágenes del producto</h3>
            <p class="mt-1 text-xs text-slate-400">
              JPG, PNG o WebP · máximo 5 MB por archivo · hasta {{ maxImages }} imágenes.
              Se suben a Cloudinary después de guardar el producto. Los archivos no
              se guardan en el borrador: si recargas la página, vuelve a seleccionarlos.
            </p>

            <div class="mt-4">
              <input
                #imageInput
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                class="block w-full max-w-md text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700"
                [disabled]="submitting() || createdProduct() !== null || selectedImages().length >= maxImages"
                (change)="onImagesSelected($event, imageInput)"
              />
            </div>

            @if (imageError(); as message) {
              <p class="mt-2 text-xs text-rose-300">{{ message }}</p>
            }

            @if (selectedImages().length > 0) {
              <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                @for (item of selectedImages(); track item.previewUrl; let index = $index) {
                  <figure class="overflow-hidden rounded-xl border border-slate-700 bg-slate-950/60">
                    <img
                      [src]="item.previewUrl"
                      [alt]="item.file.name"
                      class="aspect-video w-full object-cover"
                    />
                    <figcaption class="space-y-2 p-2">
                      <p class="truncate text-[11px] text-slate-300" [title]="item.file.name">
                        {{ item.file.name }}
                      </p>
                      <p class="text-[11px] text-slate-500">{{ kilobytes(item.file.size) }} KB</p>
                      <label class="flex items-center gap-2 text-[11px] text-slate-300">
                        <input
                          type="radio"
                          name="primaryImage"
                          [checked]="primaryIndex() === index"
                          (change)="primaryIndex.set(index)"
                          class="h-3.5 w-3.5"
                        />
                        Principal
                      </label>
                      <button
                        type="button"
                        class="w-full rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200 transition hover:bg-rose-500/20"
                        (click)="removeSelectedImage(index)"
                      >
                        Quitar
                      </button>
                    </figcaption>
                  </figure>
                }
              </div>
            }

            @if (uploadTotal() > 0) {
              <p class="mt-3 text-xs text-cyan-300" aria-live="polite">
                Subiendo imágenes: {{ uploadDone() }}/{{ uploadTotal() }}…
              </p>
            }
          </div>
        }

        <fieldset
          class="rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
          formGroupName="specs"
        >
          <legend class="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Especificaciones · {{ categoryLabel(form.controls.category.value) }}
          </legend>
          <p class="mt-1 text-xs text-slate-500">
            @if (isEdit()) {
              La categoría es fija; puedes actualizar estas especificaciones.
            } @else {
              Los campos cambian según la categoría seleccionada.
            }
          </p>

          <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (field of activeSpecFields(); track field.key) {
              <div>
                @switch (field.type) {
                  @case ('boolean') {
                    <label
                      class="flex items-center gap-2 pt-6 text-xs font-medium text-slate-300"
                    >
                      <input
                        type="checkbox"
                        [formControlName]="field.key"
                        class="h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500"
                      />
                      {{ field.label }}
                    </label>
                  }
                  @case ('select') {
                    <label
                      class="mb-1 block text-xs font-medium text-slate-300"
                      [attr.for]="'spec-' + field.key"
                    >
                      {{ field.label }}
                    </label>
                    <select
                      [id]="'spec-' + field.key"
                      [formControlName]="field.key"
                      class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
                    >
                      @if (!field.required) {
                        <option value="">Sin especificar</option>
                      }
                      @for (option of field.options ?? []; track option) {
                        <option [value]="option">{{ option }}</option>
                      }
                    </select>
                  }
                  @case ('multiselect') {
                    <label
                      class="mb-1 block text-xs font-medium text-slate-300"
                      [attr.for]="'spec-' + field.key"
                    >
                      {{ field.label }}
                    </label>
                    <select
                      multiple
                      size="4"
                      [id]="'spec-' + field.key"
                      [formControlName]="field.key"
                      class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
                    >
                      @for (option of field.options ?? []; track option) {
                        <option [value]="option">{{ option }}</option>
                      }
                    </select>
                    @if (field.hint) {
                      <p class="mt-1 text-xs text-slate-500">{{ field.hint }}</p>
                    }
                  }
                  @default {
                    <label
                      class="mb-1 block text-xs font-medium text-slate-300"
                      [attr.for]="'spec-' + field.key"
                    >
                      {{ field.label }}
                    </label>
                    <input
                      [id]="'spec-' + field.key"
                      [type]="field.type === 'text' ? 'text' : 'number'"
                      [formControlName]="field.key"
                      [step]="specStep(field)"
                      [attr.min]="field.min ?? null"
                      [attr.max]="field.max ?? null"
                      [placeholder]="field.placeholder ?? ''"
                      class="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-cyan-500"
                    />
                    @if (field.hint) {
                      <p class="mt-1 text-xs text-slate-500">{{ field.hint }}</p>
                    }
                  }
                }
                @if (showSpecError(field.key)) {
                  <p class="mt-1 text-xs text-rose-300">{{ specError(field) }}</p>
                }
              </div>
            }
          </div>
        </fieldset>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            class="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            [disabled]="submitting() || createdProduct() !== null"
          >
            @if (submitting()) {
              {{ uploadTotal() > 0 ? 'Subiendo imágenes…' : 'Guardando…' }}
            } @else {
              {{ isEdit() ? 'Guardar cambios' : 'Crear producto' }}
            }
          </button>
          <a
            routerLink="/admin/products"
            class="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-slate-500"
          >
            Cancelar
          </a>
        </div>
      </form>

      @if (isEdit() && product(); as current) {
        <app-admin-product-images
          [productId]="current.id"
          (galleryChanged)="onGalleryChanged()"
        />
      }
    </section>
  `
})
export class AdminProductFormComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly products = inject(AdminProductsService);
  private readonly gallery = inject(AdminProductImagesService);
  private readonly categoriesService = inject(AdminCategoriesService);
  private readonly drafts = new ProductDraftStore();

  protected readonly isEdit = signal(this.route.snapshot.data['mode'] === 'edit');
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitError = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly product = signal<AdminProduct | null>(null);
  protected readonly draftMessage = signal<string | null>(null);
  protected readonly draftConflict = signal<ProductDraft | null>(null);
  protected readonly hasDraft = signal(false);
  protected readonly versionConflict = signal(false);
  protected readonly maxImages = MAX_IMAGES;
  protected readonly selectedImages = signal<SelectedImage[]>([]);
  protected readonly primaryIndex = signal<number | null>(null);
  protected readonly imageError = signal<string | null>(null);
  protected readonly uploadTotal = signal(0);
  protected readonly uploadDone = signal(0);
  protected readonly createdProduct = signal<string | null>(null);
  protected readonly activeSpecFields = signal<readonly SpecField[]>(
    specFieldsFor('laptop')
  );
  protected readonly specsGroup = new FormGroup({});
  protected readonly categoryLabel = categoryLabel;

  // Categoría comercial (asociación independiente del tipo técnico).
  protected readonly commercialCategories = signal<AdminCategory[]>([]);
  protected readonly commercialCategoryId = signal('');
  protected readonly commercialLoading = signal(false);
  protected readonly commercialSaving = signal(false);
  protected readonly commercialError = signal<string | null>(null);
  protected readonly commercialSaved = signal<string | null>(null);

  private draftTimer: ReturnType<typeof setTimeout> | null = null;
  private autosaveEnabled = false;
  private suppressAutosave = false;

  protected readonly form = this.fb.group({
    category: this.fb.control<Category>('laptop'),
    name: this.fb.control('', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]),
    brand: this.fb.control('', [Validators.required, Validators.minLength(2), Validators.maxLength(40)]),
    price: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(100000)]),
    stock: this.fb.control<number | null>(0, [Validators.required, Validators.min(0), Validators.max(100000), integerValidator]),
    description: this.fb.control('', [
      Validators.required,
      Validators.minLength(20),
      Validators.maxLength(300)
    ]),
    keywords: this.fb.control('', [Validators.required, keywordsValidator]),
    imageUrl: this.fb.control('', [Validators.maxLength(500)]),
    warrantyEnabled: this.fb.control(false),
    warrantyDuration: this.fb.control<number | null>(null),
    warrantyUnit: this.fb.control<WarrantyUnit>('months'),
    specs: this.specsGroup
  });

  constructor() {
    this.rebuildSpecsGroup('laptop');
    this.applyWarrantyState(false);
  }

  ngOnInit(): void {
    this.form.valueChanges.subscribe(() => this.scheduleDraftSave());

    if (this.isEdit()) {
      
      this.form.controls.category.disable();
      void this.loadProduct();
      void this.loadCommercialCategory();
      void this.loadCommercialCategories();
    } else {
      void this.loadCommercialCategories();
      this.restoreCreateDraft();
      this.autosaveEnabled = true;
    }
  }

  ngOnDestroy(): void {
    if (this.draftTimer !== null) {
      clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }

    for (const item of this.selectedImages()) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }

  protected showError(controlName: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[controlName];

    return control.touched && control.invalid;
  }

  protected showSpecError(key: string): boolean {
    const control = this.specsGroup.get(key);

    return control !== null && control.touched && control.invalid;
  }

  protected specError(field: SpecField): string {
    switch (field.type) {
      case 'number':
      case 'integer': {
        const range =
          field.min !== undefined && field.max !== undefined
            ? ` entre ${field.min} y ${field.max}`
            : field.min !== undefined
              ? ` mayor o igual que ${field.min}`
              : field.max !== undefined
                ? ` menor o igual que ${field.max}`
                : '';

        return field.type === 'integer'
          ? `Introduce un número entero${range}.`
          : `Introduce un número${range}.`;
      }
      case 'select':
        return 'Selecciona una opción válida.';
      case 'multiselect':
        return 'Selecciona al menos una opción.';
      case 'text':
        return (
          field.patternMessage ??
          (field.required ? 'Completa este campo.' : 'Revisa el formato.')
        );
      default:
        return 'Revisa este campo.';
    }
  }

  protected specStep(field: SpecField): number | string {
    if (field.type === 'integer') {
      return 1;
    }

    return field.step ?? 'any';
  }

  protected onCategoryChanged(): void {
    if (this.isEdit()) {
      return;
    }

    this.rebuildSpecsGroup(this.form.controls.category.value);
    this.submitError.set(null);
    this.success.set(null);
  }

  protected onWarrantyChanged(): void {
    this.applyWarrantyState(this.form.controls.warrantyEnabled.value);
  }

  private applyWarrantyState(enabled: boolean): void {
    const duration = this.form.controls.warrantyDuration;
    const unit = this.form.controls.warrantyUnit;

    if (enabled) {
      duration.setValidators([
        Validators.required,
        Validators.min(1),
        integerValidator
      ]);
      unit.setValidators([Validators.required]);
      duration.enable({ emitEvent: false });
      unit.enable({ emitEvent: false });
    } else {
      duration.clearValidators();
      unit.clearValidators();
      duration.disable({ emitEvent: false });
      unit.disable({ emitEvent: false });
    }

    duration.updateValueAndValidity({ emitEvent: false });
    unit.updateValueAndValidity({ emitEvent: false });
  }

  /** Reconstruye los controles de especificaciones para la categoría dada. */
  private rebuildSpecsGroup(category: Category): void {
    for (const key of Object.keys(this.specsGroup.controls)) {
      this.specsGroup.removeControl(key);
    }

    for (const field of specFieldsFor(category)) {
      this.specsGroup.addControl(
        field.key,
        new FormControl<SpecControlValue>(defaultSpecValue(field), {
          validators: specFieldValidators(field)
        })
      );
    }

    this.activeSpecFields.set(specFieldsFor(category));
  }

  /**
   * Vuelca las especificaciones del producto o de un borrador sobre los
   * controles activos. Los campos que falten conservan su valor por defecto.
   */
  private applySpecs(values: Record<string, SpecValue>): void {
    for (const field of this.activeSpecFields()) {
      const control = this.specsGroup.get(field.key);

      if (control === null) {
        continue;
      }

      control.setValue(specValueForControl(field, values[field.key]), {
        emitEvent: false
      });
    }
  }

  protected onImagesSelected(event: Event, input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.imageError.set(null);

    if (files.length === 0) {
      return;
    }

    const available = MAX_IMAGES - this.selectedImages().length;
    const accepted: SelectedImage[] = [];
    let error: string | null = null;

    for (const file of files) {
      if (accepted.length + this.selectedImages().length >= MAX_IMAGES) {
        error = `Solo se permiten ${MAX_IMAGES} imágenes por producto.`;
        break;
      }

      if (!ALLOWED_MIME.includes(file.type)) {
        error = `${file.name}: formato no permitido. Usa JPG, PNG o WebP.`;
        continue;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        error = `${file.name}: supera el límite de 5 MB.`;
        continue;
      }

      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    if (available <= 0) {
      this.imageError.set(`Solo se permiten ${MAX_IMAGES} imágenes por producto.`);
      return;
    }

    this.selectedImages.update((current) => [...current, ...accepted]);

    if (this.primaryIndex() === null && accepted.length > 0) {
      this.primaryIndex.set(this.selectedImages().length - accepted.length);
    }

    if (error !== null) {
      this.imageError.set(error);
    }
  }

  protected removeSelectedImage(index: number): void {
    const items = this.selectedImages();
    const target = items[index];

    if (target === undefined) {
      return;
    }

    URL.revokeObjectURL(target.previewUrl);
    this.selectedImages.set(items.filter((_, position) => position !== index));

    const primary = this.primaryIndex();

    if (primary === index) {
      this.primaryIndex.set(null);
    } else if (primary !== null && primary > index) {
      this.primaryIndex.set(primary - 1);
    }
  }

  protected kilobytes(bytes: number): number {
    return Math.round(bytes / 1024);
  }

  protected applyDraft(draft: ProductDraft): void {
    this.patchFormFromDraft(draft);
    this.draftConflict.set(null);
    this.hasDraft.set(true);
    this.draftMessage.set(
      'Borrador aplicado. Revisa los datos y guarda cuando estén listos.'
    );
  }

  protected discardDraft(): void {
    const mode = this.isEdit() ? 'edit' : 'create';
    const productId = this.product()?.id ?? null;

    this.drafts.clear(mode, productId);
    this.hasDraft.set(false);
    this.draftConflict.set(null);
    this.draftMessage.set('Borrador descartado.');

    if (this.isEdit() && this.product() !== null) {
      this.patchFormFromProduct(this.product() as AdminProduct);
    } else if (!this.isEdit()) {
      this.form.reset({
        
        category: 'laptop',
        name: '',
        brand: '',
        price: null,
        stock: 0,
        description: '',
        keywords: '',
        imageUrl: '',
        warrantyEnabled: false,
        warrantyDuration: null,
        warrantyUnit: 'months'
      });
      this.rebuildSpecsGroup('laptop');
      this.applyWarrantyState(false);
    }
  }

  protected async refreshVersion(): Promise<void> {
    const current = this.product();

    if (current === null) {
      return;
    }

    try {
      const fresh = await this.products.getById(current.id);
      this.product.set(fresh);
      this.versionConflict.set(false);
      this.success.set(
        `Versión actualizada a v${fresh.version}. Los datos del formulario se conservan.`
      );
    } catch (error) {
      this.submitError.set(describeHttpError(error));
    }
  }

  protected onGalleryChanged(): void {
    void this.refreshVersion();
  }

  protected async submit(): Promise<void> {
    if (this.submitting() || this.createdProduct() !== null) {
      return;
    }

    this.submitError.set(null);
    this.success.set(null);
    this.versionConflict.set(false);
    this.form.markAllAsTouched();

    console.log('ESTADO GENERAL:', {
  status: this.form.status,
  invalid: this.form.invalid,
  errors: this.form.errors
});

console.log('CONTROLES PRINCIPALES:',
  Object.fromEntries(
    Object.entries(this.form.controls).map(([key, control]) => [
      key,
      {
        value: control.value,
        status: control.status,
        errors: control.errors
      }
    ])
  )
);

console.log('ESTADO SPECS:', {
  status: this.specsGroup.status,
  invalid: this.specsGroup.invalid,
  errors: this.specsGroup.errors
});

console.log(
  'DETALLE DE ESPECIFICACIONES:',
  this.activeSpecFields().map((field) => {
    const control = this.specsGroup.get(field.key);

    return {
      key: field.key,
      value: control?.value,
      status: control?.status,
      errors: control?.errors
    };
  })
);


    if (this.form.invalid) {
      return;
    }

    const raw = this.form.getRawValue();
    const keywords = parseKeywords(raw.keywords);
    const imageUrl = raw.imageUrl.trim();
    const specs = assembleSpecsFromForm(raw.category, raw.specs as Record<string, unknown>);
    const warranty: ProductWarranty | null =
      raw.warrantyEnabled && raw.warrantyDuration !== null
        ? { duration: raw.warrantyDuration, unit: raw.warrantyUnit }
        : null;

    this.submitting.set(true);

    try {
      if (this.isEdit()) {
        const current = this.product();

        if (current === null) {
          this.submitError.set('No se ha cargado el producto a editar.');
          return;
        }

        const input: AdminProductUpdateInput = {
          expectedVersion: current.version,
          name: raw.name.trim(),
          brand: raw.brand.trim(),
          price: raw.price ?? 0,
          stock: raw.stock ?? 0,
          description: raw.description.trim(),
          keywords,
          specs,
          imageUrl: imageUrl.length > 0 ? imageUrl : null,
          warranty
        };

        const updated = await this.products.update(current.id, input);
        this.product.set(updated);
        this.clearDraft();
        this.success.set('Cambios guardados correctamente.');
      } else {
        const input: AdminProductCreateInput = {
          
          category: raw.category,
          name: raw.name.trim(),
          brand: raw.brand.trim(),
          price: raw.price ?? 0,
          currency: 'USD',
          stock: raw.stock ?? 0,
          description: raw.description.trim(),
          keywords,
          specs,
          ...(imageUrl.length > 0 ? { imageUrl } : {}),
          ...(warranty !== null ? { warranty } : {})
        };

        const created = await this.products.create(input);
        this.createdProduct.set(created.id);
        this.clearDraft();

        // La categoría comercial se asigna después de crear: el producto ya
        // tiene ID y la asociación vive en CATALOG_CATEGORIES_TABLE.
        let categoryProblem: string | null = null;
        const categoryId = this.commercialCategoryId();

        if (categoryId.length > 0) {
          try {
            const assignment = await this.categoriesService.assign(
              categoryId,
              created.id
            );
            this.commercialCategoryId.set(assignment.categoryId);
          } catch (error) {
            categoryProblem = describeHttpError(error);
          }
        }

        const failures = await this.uploadSelectedImages(created.id);
        const problems: string[] = [];

        if (categoryProblem !== null) {
          problems.push(
            `no se pudo asignar la categoría comercial (${categoryProblem}). ` +
              'Puedes cambiarla desde el listado o al editar el producto'
          );
        }

        if (failures.length > 0) {
          problems.push(
            `${failures.length} imagen(es) no se pudieron subir: ` +
              `${failures.join(', ')}. Puedes reintentarlo desde su galería`
          );
        }

        if (problems.length > 0) {
          this.submitError.set(
            `El producto se creó, pero ${problems.join('; ')}.`
          );
          return;
        }

        this.success.set('Producto creado con sus imágenes.');
        await this.router.navigate(['/admin/products', created.id, 'images']);
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.versionConflict.set(true);
      }

      this.submitError.set(describeHttpError(error));
    } finally {
      this.submitting.set(false);
    }
  }

  private async uploadSelectedImages(productId: string): Promise<string[]> {
    const items = this.selectedImages();
    const failures: string[] = [];
    const uploaded: { index: number; imageId: string }[] = [];

    this.uploadTotal.set(items.length);
    this.uploadDone.set(0);

    for (let index = 0; index < items.length; index += 1) {
      try {
        const response = await this.gallery.upload(productId, items[index]!.file);
        uploaded.push({ index, imageId: response.image.imageId });
      } catch {
        failures.push(items[index]!.file.name);
      } finally {
        this.uploadDone.update((done) => done + 1);
      }
    }

    const primary = this.primaryIndex();

    if (primary !== null && uploaded.length > 0) {
      const target = uploaded.find((entry) => entry.index === primary);

      if (target !== undefined && target.index !== 0) {
        try {
          await this.gallery.setPrimary(productId, target.imageId);
        } catch {
          failures.push('imagen principal');
        }
      }
    }

    return failures;
  }

  private async loadProduct(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (id === null) {
      this.loadError.set('No se ha indicado el producto a editar.');
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);

    try {
      const product = await this.products.getById(id);
      this.product.set(product);
      this.patchFormFromProduct(product);
      this.restoreEditDraft(product);
      this.autosaveEnabled = true;
    } catch (error) {
      this.loadError.set(describeHttpError(error));
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Carga las categorías comerciales disponibles para el formulario. Es
   * complementaria: si falla, el formulario del producto sigue operativo.
   */
  private async loadCommercialCategories(): Promise<void> {
    this.commercialLoading.set(true);
    this.commercialError.set(null);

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

      this.commercialCategories.set(all);

      if (!this.isEdit()) {
        const current = this.commercialCategoryId();

        if (current.length === 0 || !all.some((item) => item.id === current)) {
          // Por defecto, «Sin categoría» (registro reservado) o la primera activa.
          this.commercialCategoryId.set(
            all.find((item) => item.id === 'uncategorized')?.id ??
              all.find((item) => item.isActive)?.id ??
              ''
          );
        }
      }
    } catch (error) {
      this.commercialError.set(describeHttpError(error));
    } finally {
      this.commercialLoading.set(false);
    }
  }

  /** Carga la categoría comercial actual del producto en edición. */
  private async loadCommercialCategory(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');

    if (id === null) {
      return;
    }

    try {
      const assignments = await this.categoriesService.assignments([id]);
      const current = assignments.items.find((item) => item.productId === id);
      this.commercialCategoryId.set(current?.categoryId ?? '');
    } catch (error) {
      this.commercialError.set(describeHttpError(error));
    }
  }

  /** Categorías activas más la actual si está desactivada. */
  protected commercialOptions(): AdminCategory[] {
    const currentId = this.commercialCategoryId();

    return this.commercialCategories().filter(
      (category) => category.isActive || category.id === currentId
    );
  }

  /**
   * En edición reasigna solo la asociación comercial del producto (sin guardar
   * el formulario ni tocar sus datos). En creación guarda la selección para
   * aplicarla justo después de crear el producto.
   */
  protected async changeCommercialCategory(event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const categoryId = select.value;

    if (categoryId.length === 0 || this.commercialSaving()) {
      select.value = this.commercialCategoryId();
      return;
    }

    if (!this.isEdit()) {
      this.commercialCategoryId.set(categoryId);
      this.commercialError.set(null);
      this.commercialSaved.set(null);
      return;
    }

    const product = this.product();

    if (product === null || categoryId === this.commercialCategoryId()) {
      select.value = this.commercialCategoryId();
      return;
    }

    this.commercialSaving.set(true);
    this.commercialError.set(null);
    this.commercialSaved.set(null);

    try {
      const assignment = await this.categoriesService.assign(
        categoryId,
        product.id
      );
      this.commercialCategoryId.set(assignment.categoryId);
      this.commercialSaved.set(
        `Categoría comercial actualizada a «${assignment.categoryName}».`
      );
    } catch (error) {
      this.commercialError.set(describeHttpError(error));
      select.value = this.commercialCategoryId();
    } finally {
      this.commercialSaving.set(false);
    }
  }

  private restoreCreateDraft(): void {
    const result = this.drafts.load('create');

    if (result.status === 'invalid') {
      this.draftMessage.set(
        'Se descartó un borrador antiguo incompatible con este formulario.'
      );
      return;
    }

    if (result.status === 'ok') {
      this.patchFormFromDraft(result.draft);
      this.hasDraft.set(true);
      this.draftMessage.set(
        'Borrador recuperado. Revisa los datos antes de crear el producto.'
      );
    }
  }

  private restoreEditDraft(product: AdminProduct): void {
    const result = this.drafts.load('edit', product.id);

    if (result.status === 'invalid') {
      this.draftMessage.set(
        'Se descartó un borrador antiguo incompatible con este formulario.'
      );
      return;
    }

    if (result.status !== 'ok') {
      return;
    }

    this.hasDraft.set(true);

    if (result.draft.baseVersion === product.version) {
      this.patchFormFromDraft(result.draft);
      this.draftMessage.set(
        'Borrador recuperado para la versión actual del producto.'
      );
      return;
    }

    // No se sobrescribe la versión del servidor sin decisión del administrador.
    this.draftConflict.set(result.draft);
    this.draftMessage.set(
      `Hay un borrador de la versión ${result.draft.baseVersion ?? 0}, pero el ` +
        `producto está en la versión ${product.version}. Elige cómo continuar.`
    );
  }

  private patchFormFromProduct(product: AdminProduct): void {
    this.withSuppressedAutosave(() => {
      this.form.patchValue({
        
        category: product.category,
        name: product.name,
        brand: product.brand,
        price: product.price,
        stock: product.stock,
        description: product.description,
        keywords: product.keywords.join(', '),
        imageUrl: product.imageUrl ?? '',
        warrantyEnabled: product.warranty !== undefined,
        warrantyDuration: product.warranty?.duration ?? null,
        warrantyUnit: product.warranty?.unit ?? 'months'
      });

      this.rebuildSpecsGroup(product.category);
      this.applySpecs(product.specs);
      this.applyWarrantyState(product.warranty !== undefined);
    });
  }

  private patchFormFromDraft(draft: ProductDraft): void {
  this.withSuppressedAutosave(() => {
    const compatibleForm = { ...draft.form };
    delete compatibleForm.id;

    const { specs, ...rest } = compatibleForm;

    this.form.patchValue(rest);
    this.rebuildSpecsGroup(draft.form.category);
    this.applySpecs(parseDraftSpecs(specs));
    this.applyWarrantyState(
      typeof compatibleForm.warrantyEnabled === 'boolean'
        ? compatibleForm.warrantyEnabled
        : this.form.controls.warrantyEnabled.value
    );
  });
}

  private withSuppressedAutosave(action: () => void): void {
    this.suppressAutosave = true;

    try {
      action();
    } finally {
      this.suppressAutosave = false;
    }
  }

  private scheduleDraftSave(): void {
    if (!this.autosaveEnabled || this.suppressAutosave || this.submitting()) {
      return;
    }

    if (this.draftTimer !== null) {
      clearTimeout(this.draftTimer);
    }

    this.draftTimer = setTimeout(() => {
      this.draftTimer = null;
      this.persistDraft();
    }, DRAFT_DEBOUNCE_MS);
  }

  private persistDraft(): void {
    const raw = this.form.getRawValue();
    const form: ProductDraftForm = {
      
      category: raw.category,
      name: raw.name,
      brand: raw.brand,
      price: raw.price,
      stock: raw.stock,
      description: raw.description,
      keywords: raw.keywords,
      imageUrl: raw.imageUrl,
      warrantyEnabled: raw.warrantyEnabled,
      warrantyDuration: raw.warrantyDuration,
      warrantyUnit: raw.warrantyUnit,
      specs: JSON.stringify(raw.specs)
    };

    const saved = this.isEdit()
      ? this.drafts.save('edit', form, {
          productId: this.product()?.id ?? null,
          baseVersion: this.product()?.version ?? null
        })
      : this.drafts.save('create', form);

    if (saved) {
      this.hasDraft.set(true);
    }
  }

  private clearDraft(): void {
    const mode = this.isEdit() ? 'edit' : 'create';

    this.drafts.clear(mode, this.product()?.id ?? null);
    this.hasDraft.set(false);
    this.draftConflict.set(null);
    this.draftMessage.set(null);
  }
}
