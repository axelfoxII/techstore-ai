import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Aviso reutilizable para funciones cuya API todavía no existe.
 * No simula llamadas ni inventa endpoints: documenta el bloqueo.
 */
@Component({
  selector: 'app-blocked-feature',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100"
      role="status"
    >
      <p class="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
        Función bloqueada por contrato
      </p>
      <h3 class="mt-1 text-base font-semibold text-amber-50">{{ title() }}</h3>
      <p class="mt-2 leading-relaxed text-amber-100/90">{{ description() }}</p>

      @if (endpoints().length > 0) {
        <div class="mt-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
            Contrato requerido (no disponible en el backend actual)
          </p>
          <ul class="mt-1 space-y-1 font-mono text-xs text-amber-100/90">
            @for (endpoint of endpoints(); track endpoint) {
              <li>{{ endpoint }}</li>
            }
          </ul>
        </div>
      }

      <ng-content />
    </section>
  `
})
export class BlockedFeatureComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly endpoints = input<string[]>([]);
}
