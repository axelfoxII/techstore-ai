import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  AdminCategory,
  AdminCategoryCreateInput,
  AdminCategoryListResponse,
  AdminCategoryProductListResponse,
  AdminCategoryUpdateInput,
  CatalogAssignmentsResponse,
  CatalogProductAssignment
} from '../models/admin.model';

/**
 * Cliente administrativo de categorías comerciales.
 *
 * La categoría técnica del producto (`laptop|monitor|peripheral|component`) no
 * se toca: este servicio solo gestiona la asociación comercial persistida en
 * `CATALOG_CATEGORIES_TABLE`.
 */
@Injectable({ providedIn: 'root' })
export class AdminCategoriesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private url(id?: string): string {
    return id === undefined
      ? `${this.baseUrl}/admin/categories`
      : `${this.baseUrl}/admin/categories/${encodeURIComponent(id)}`;
  }

  list(query: { limit?: number; cursor?: string } = {}): Promise<AdminCategoryListResponse> {
    let params = new HttpParams().set('limit', String(query.limit ?? 50));

    if (query.cursor !== undefined) {
      params = params.set('cursor', query.cursor);
    }

    return firstValueFrom(
      this.http.get<AdminCategoryListResponse>(this.url(), {
        params,
        withCredentials: true
      })
    );
  }

  getById(id: string): Promise<AdminCategory> {
    return firstValueFrom(
      this.http.get<AdminCategory>(this.url(id), { withCredentials: true })
    );
  }

  create(input: AdminCategoryCreateInput): Promise<AdminCategory> {
    return firstValueFrom(
      this.http.post<AdminCategory>(this.url(), input, { withCredentials: true })
    );
  }

  update(id: string, input: AdminCategoryUpdateInput): Promise<AdminCategory> {
    return firstValueFrom(
      this.http.patch<AdminCategory>(this.url(id), input, {
        withCredentials: true
      })
    );
  }

  remove(id: string, expectedVersion: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(this.url(id), {
        body: { expectedVersion },
        withCredentials: true
      })
    );
  }

  listProducts(
    id: string,
    query: { limit?: number; cursor?: string } = {}
  ): Promise<AdminCategoryProductListResponse> {
    let params = new HttpParams().set('limit', String(query.limit ?? 20));

    if (query.cursor !== undefined) {
      params = params.set('cursor', query.cursor);
    }

    return firstValueFrom(
      this.http.get<AdminCategoryProductListResponse>(
        `${this.url(id)}/products`,
        { params, withCredentials: true }
      )
    );
  }

  /** Resuelve la categoría comercial de hasta 100 productos a la vez. */
  assignments(productIds: string[]): Promise<CatalogAssignmentsResponse> {
    const params = new HttpParams().set('productIds', productIds.join(','));

    return firstValueFrom(
      this.http.get<CatalogAssignmentsResponse>(`${this.url()}/assignments`, {
        params,
        withCredentials: true
      })
    );
  }

  assign(
    categoryId: string,
    productId: string
  ): Promise<CatalogProductAssignment> {
    return firstValueFrom(
      this.http.put<CatalogProductAssignment>(
        `${this.url(categoryId)}/products/${encodeURIComponent(productId)}`,
        {},
        { withCredentials: true }
      )
    );
  }
}
