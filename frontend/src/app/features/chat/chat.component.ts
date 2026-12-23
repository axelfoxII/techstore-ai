import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ChatService } from '../../core/services/chat.service';
import type { ChatMessage, Product } from '../../core/models/product.model';
import { ProductCardComponent } from '../catalog/product-card.component';
import { ProductDetailModalComponent } from '../catalog/product-detail-modal.component';

const SUGGESTIONS = [
  'Busco una laptop Ryzen 7 con 16 GB por menos de 900 USD',
  'Muéstrame monitores de 27 pulgadas',
  '¿Hay stock del per-006?',
  'Compara lap-002 con lap-005'
];

@Component({
  selector: 'app-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ProductCardComponent, ProductDetailModalComponent],
  template: `
    <section class="flex h-full flex-col gap-4">
      <div
        #scrollArea
        class="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6"
        aria-live="polite"
      >
        @if (messages().length === 0) {
          <div class="mx-auto max-w-xl py-10 text-center">
            <p class="text-lg font-semibold text-white">
              ¿Qué estás buscando?
            </p>
            <p class="mt-2 text-sm text-slate-400">
              Pregunta por categoría, especificaciones, presupuesto o disponibilidad.
              Todas las recomendaciones se basan en el catálogo real.
            </p>
            <div class="mt-6 flex flex-wrap justify-center gap-2">
              @for (suggestion of suggestions; track suggestion) {
                <button
                  type="button"
                  class="rounded-full border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs text-slate-300 transition hover:border-cyan-500/60 hover:text-cyan-300"
                  (click)="sendSuggestion(suggestion)"
                  [disabled]="loading()"
                >
                  {{ suggestion }}
                </button>
              }
            </div>
          </div>
        }

        @for (message of messages(); track $index) {
          @if (message.role === 'user') {
            <div class="flex justify-end">
              <p
                class="max-w-[85%] rounded-2xl rounded-br-sm bg-cyan-500 px-4 py-2.5 text-sm font-medium text-slate-950"
              >
                {{ message.text }}
              </p>
            </div>
          } @else {
            <div class="space-y-3">
              <div class="flex items-start gap-3">
                <span
                  class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-800 text-xs font-bold text-cyan-400"
                >
                  IA
                </span>
                <p
                  class="max-w-[85%] whitespace-pre-line rounded-2xl rounded-tl-sm border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm leading-relaxed text-slate-200"
                >
                  {{ message.text }}
                </p>
              </div>

              @if (message.products && message.products.length > 0) {
                <div class="grid gap-3 pl-11 sm:grid-cols-2">
                  @for (product of message.products; track product.id) {
                    <app-product-card
                      [product]="product"
                      (view)="openDetail($event)"
                    />
                  }
                </div>
              }

              @if (message.alternatives && message.alternatives.length > 0) {
                <div class="space-y-2 pl-11">
                  <p class="text-xs font-semibold uppercase tracking-wide text-amber-300">
                    Alternativas (no cumplen todos los criterios)
                  </p>
                  <div class="grid gap-3 sm:grid-cols-2">
                    @for (product of message.alternatives; track product.id) {
                      <app-product-card
                        [product]="product"
                        (view)="openDetail($event)"
                      />
                    }
                  </div>
                </div>
              }
            </div>
          }
        }

        @if (loading()) {
          <div class="flex items-center gap-3 pl-11 text-sm text-slate-400">
            <span class="h-2 w-2 animate-pulse rounded-full bg-cyan-400"></span>
            <span class="h-2 w-2 animate-pulse rounded-full bg-cyan-400 [animation-delay:150ms]"></span>
            <span class="h-2 w-2 animate-pulse rounded-full bg-cyan-400 [animation-delay:300ms]"></span>
            <span>Consultando el catálogo…</span>
          </div>
        }

        @if (error()) {
          <div
            class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            role="alert"
          >
            {{ error() }}
          </div>
        }
      </div>

      <form
        class="flex items-end gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-2"
        (ngSubmit)="send()"
      >
        <label class="sr-only" for="chat-input">Mensaje</label>
        <textarea
          id="chat-input"
          name="message"
          rows="1"
          [(ngModel)]="draft"
          (keydown.enter)="onEnter($event)"
          [disabled]="loading()"
          maxlength="1000"
          placeholder="Escribe tu pregunta… (Enter para enviar)"
          class="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        ></textarea>
        <button
          type="submit"
          class="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          [disabled]="loading() || draft().trim().length === 0"
        >
          Enviar
        </button>
      </form>

      @if (selectedProduct(); as current) {
        <app-product-detail-modal
          [product]="current"
          (closed)="closeDetail()"
        />
      }
    </section>
  `
})
export class ChatComponent {
  private readonly chatService = inject(ChatService);
  private readonly scrollArea =
    viewChild<ElementRef<HTMLElement>>('scrollArea');

  protected readonly suggestions = SUGGESTIONS;
  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly draft = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly selectedProduct = signal<Product | null>(null);

  private conversationId: string | undefined;

  protected openDetail(product: Product): void {
    this.selectedProduct.set(product);
  }

  protected closeDetail(): void {
    this.selectedProduct.set(null);
  }

  protected sendSuggestion(suggestion: string): void {
    this.draft.set(suggestion);
    this.send();
  }

  protected onEnter(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;

    if (keyboardEvent.shiftKey) {
      return;
    }

    event.preventDefault();
    this.send();
  }

  protected send(): void {
    const text = this.draft().trim();

    if (!text || this.loading()) {
      return;
    }

    this.messages.update((messages) => [
      ...messages,
      { role: 'user', text }
    ]);
    this.draft.set('');
    this.loading.set(true);
    this.error.set(null);
    this.scrollToBottom();

    this.chatService.send(text, this.conversationId).subscribe({
      next: (response) => {
        this.conversationId = response.conversationId;
        this.messages.update((messages) => [
          ...messages,
          {
            role: 'assistant',
            text: response.message,
            resultType: response.resultType,
            products: response.products,
            alternatives: response.alternatives
          }
        ]);
        this.loading.set(false);
        this.scrollToBottom();
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(this.describeError(error));
        this.scrollToBottom();
      }
    });
  }

  private scrollToBottom(): void {
    queueMicrotask(() => {
      const element = this.scrollArea()?.nativeElement;

      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    });
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'No se pudo contactar con el backend. Verifica que esté en ejecución en http://localhost:3000.';
      }

      if (error.status === 503 && error.error?.code === 'AI_NOT_CONFIGURED') {
        return 'La integración con DeepSeek no está configurada en el backend.';
      }

      const message = error.error?.message;

      if (typeof message === 'string' && message.length > 0) {
        return message;
      }

      return `El backend respondió con un error (HTTP ${error.status}).`;
    }

    return 'Ocurrió un error inesperado al enviar el mensaje.';
  }
}
