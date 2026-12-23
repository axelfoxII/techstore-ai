import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ChatComponent } from '../chat/chat.component';

@Component({
  selector: 'app-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatComponent],
  template: `
    <div class="mb-4">
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">
        Encuentra tu próximo equipo
      </h1>
      <p class="mt-1 max-w-2xl text-sm text-slate-400">
        Describe lo que necesitas. Los precios, especificaciones y la disponibilidad
        provienen del catálogo real; el asistente no inventa datos.
      </p>
    </div>

    <div class="min-h-[60vh] flex-1">
      <app-chat class="block h-full" />
    </div>
  `
})
export class ChatPageComponent {}
