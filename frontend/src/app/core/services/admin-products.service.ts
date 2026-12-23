import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  AdminProduct,
  AdminProductCreateInput,
  AdminProductQuery,
  AdminProductUpdateInput,
  ProductListResponse,
  ProductPurgeResult
} from '../models/admin.model';

/**
 * CRUD administrativo real de productos.
 *
 * Todas las peticiones usan `withCredentials` porque la sesión ADMIN viaja en
 * una cookie `httpOnly`. `remove` es una baja lógica y exige `expectedVersion`
 * para no pisar cambios concurrentes. `reactivate` revierte la baja y
 * `permanentDelete` purga físicamente un producto inactivo.
 */
@Injectable({ providedIn: 'root' })
export class AdminProductsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private url(id?: string): string {
    return id === undefined
      ? `${this.baseUrl}/admin/products`
      : `${this.baseUrl}/admin/products/${encodeURIComponent(id)}`;
  }

  list(query: AdminProductQuery = {}): Promise<ProductListResponse> {
    let params = new HttpParams().set('limit', String(query.limit ?? 20));

    if (query.q !== undefined && query.q.trim().length > 0) {
      params = params.set('q', query.q.trim());
    }

    if (query.category !== undefined) {
      params = params.set('category', query.category);
    }

    if (query.cursor !== undefined) {
      params = params.set('cursor', query.cursor);
    }

    if (query.includeDeleted === true) {
      params = params.set('includeDeleted', 'true');
    }

    return firstValueFrom(
      this.http.get<ProductListResponse>(this.url(), {
        params,
        withCredentials: true
      })
    );
  }

  getById(id: string): Promise<AdminProduct> {
    return firstValueFrom(
      this.http.get<AdminProduct>(this.url(id), { withCredentials: true })
    );
  }

  create(input: AdminProductCreateInput): Promise<AdminProduct> {
    return firstValueFrom(
      this.http.post<AdminProduct>(this.url(), input, {
        withCredentials: true
      })
    );
  }

  update(id: string, input: AdminProductUpdateInput): Promise<AdminProduct> {
    return firstValueFrom(
      this.http.patch<AdminProduct>(this.url(id), input, {
        withCredentials: true
      })
    );
  }

  remove(id: string, expectedVersion: number): Promise<AdminProduct> {
    return firstValueFrom(
      this.http.delete<AdminProduct>(this.url(id), {
        body: { expectedVersion },
        withCredentials: true
      })
    );
  }

  reactivate(id: string, expectedVersion: number): Promise<AdminProduct> {
    return firstValueFrom(
      this.http.post<AdminProduct>(
        `${this.url(id)}/reactivate`,
        { expectedVersion },
        { withCredentials: true }
      )
    );
  }

  permanentDelete(
    id: string,
    expectedVersion: number,
    confirmation: string
  ): Promise<ProductPurgeResult> {
    return firstValueFrom(
      this.http.delete<ProductPurgeResult>(`${this.url(id)}/permanent`, {
        body: { expectedVersion, confirmation },
        withCredentials: true
      })
    );
  }
}
