import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { AdminUser, SessionResponse } from '../models/admin.model';

type SessionStatus = 'unknown' | 'loading' | 'authenticated' | 'anonymous';

/**
 * Sesión administrativa. Usa exclusivamente los endpoints reales de
 * autenticación (`/api/auth/login`, `/api/auth/me`, `/api/auth/logout`).
 * La cookie de sesión es `httpOnly`, por lo que todas las peticiones se
 * envían con `withCredentials`.
 */
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly userState = signal<AdminUser | null>(null);
  private readonly statusState = signal<SessionStatus>('unknown');
  private sessionRequest: Promise<boolean> | null = null;

  readonly user = this.userState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly isAdmin = computed(() => this.userState()?.role === 'ADMIN');

  /** Resuelve si hay sesión activa, reutilizando la petición en curso. */
  ensureSession(): Promise<boolean> {
    if (this.statusState() === 'authenticated') {
      return Promise.resolve(true);
    }

    if (this.sessionRequest !== null) {
      return this.sessionRequest;
    }

    const request = this.loadSession().finally(() => {
      if (this.sessionRequest === request) {
        this.sessionRequest = null;
      }
    });

    this.sessionRequest = request;

    return request;
  }

  async login(email: string, password: string): Promise<AdminUser> {
    this.statusState.set('loading');

    try {
      const response = await firstValueFrom(
        this.http.post<SessionResponse>(
          `${this.baseUrl}/auth/login`,
          { email, password },
          { withCredentials: true }
        )
      );

      this.userState.set(response.user);
      this.statusState.set('authenticated');

      return response.user;
    } catch (error) {
      this.userState.set(null);
      this.statusState.set('anonymous');
      throw error;
    }
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post<void>(
          `${this.baseUrl}/auth/logout`,
          {},
          { withCredentials: true }
        )
      );
    } finally {
      this.userState.set(null);
      this.statusState.set('anonymous');
    }
  }

  private async loadSession(): Promise<boolean> {
    this.statusState.set('loading');

    try {
      const response = await firstValueFrom(
        this.http.get<SessionResponse>(`${this.baseUrl}/auth/me`, {
          withCredentials: true
        })
      );

      this.userState.set(response.user);
      this.statusState.set('authenticated');

      return true;
    } catch {
      this.userState.set(null);
      this.statusState.set('anonymous');

      return false;
    }
  }
}
