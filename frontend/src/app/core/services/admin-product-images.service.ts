import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  GalleryResponse,
  RemoveImageResponse,
  UploadImageResponse
} from '../models/admin.model';

/**
 * Galería de imágenes mediante los endpoints reales de F2.3.
 * El campo de subida debe llamarse `image` (multer.single('image')).
 */
@Injectable({ providedIn: 'root' })
export class AdminProductImagesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private url(productId: string, suffix = ''): string {
    return `${this.baseUrl}/admin/products/${encodeURIComponent(productId)}/images${suffix}`;
  }

  list(productId: string): Promise<GalleryResponse> {
    return firstValueFrom(
      this.http.get<GalleryResponse>(this.url(productId), {
        withCredentials: true
      })
    );
  }

  upload(productId: string, file: File): Promise<UploadImageResponse> {
    const form = new FormData();
    form.append('image', file, file.name);

    return firstValueFrom(
      this.http.post<UploadImageResponse>(this.url(productId), form, {
        withCredentials: true
      })
    );
  }

  replace(
    productId: string,
    imageId: string,
    file: File
  ): Promise<UploadImageResponse> {
    const form = new FormData();
    form.append('image', file, file.name);

    return firstValueFrom(
      this.http.put<UploadImageResponse>(
        this.url(productId, `/${encodeURIComponent(imageId)}`),
        form,
        { withCredentials: true }
      )
    );
  }

  setPrimary(productId: string, imageId: string): Promise<GalleryResponse> {
    return firstValueFrom(
      this.http.patch<GalleryResponse>(
        this.url(productId, `/${encodeURIComponent(imageId)}/primary`),
        {},
        { withCredentials: true }
      )
    );
  }

  remove(productId: string, imageId: string): Promise<RemoveImageResponse> {
    return firstValueFrom(
      this.http.delete<RemoveImageResponse>(
        this.url(productId, `/${encodeURIComponent(imageId)}`),
        { withCredentials: true }
      )
    );
  }
}
