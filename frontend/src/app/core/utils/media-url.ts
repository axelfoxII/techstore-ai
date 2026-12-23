import { environment } from '../../../environments/environment';

/**
 * Convierte una ruta relativa de `/media/...` en una URL absoluta del backend.
 * Las URLs absolutas (por ejemplo, imágenes heredadas) se devuelven intactas.
 */
export function resolveMediaUrl(url: string | undefined): string | null {
  if (!url || url.trim().length === 0) {
    return null;
  }

  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:')) {
    return url;
  }

  const base = environment.mediaBaseUrl.replace(/\/+$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;

  return `${base}${path}`;
}
