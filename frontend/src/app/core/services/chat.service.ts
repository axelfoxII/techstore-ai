import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { ChatResponse } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  send(message: string, conversationId?: string): Observable<ChatResponse> {
    const body = conversationId
      ? { message, conversationId }
      : { message };

    return this.http.post<ChatResponse>(`${this.baseUrl}/chat`, body);
  }
}
