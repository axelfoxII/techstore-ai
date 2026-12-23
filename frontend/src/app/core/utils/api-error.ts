import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorBody, RemovedImageFileResult } from '../models/admin.model';

/** Extrae un mensaje legible del contrato de error del backend. */
export function describeHttpError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as Partial<ApiErrorBody> | string | null;

    if (body && typeof body === 'object' && typeof body.message === 'string') {
      const detail =
        body.details && body.details.length > 0
          ? ` (${body.details.map((item) => `${item.path}: ${item.message}`).join('; ')})`
          : '';

      return `${body.message}${detail}`;
    }

    if (typeof body === 'string' && body.trim().length > 0) {
      return body;
    }

    if (error.status === 0) {
      return 'No se pudo contactar con el backend. Comprueba que el servidor esté iniciado.';
    }

    return `Error HTTP ${error.status}.`;
  }

  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }

  return 'Ha ocurrido un error inesperado.';
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 401;
}

/** Traduce el resultado físico del borrado a un texto para el administrador. */
export function describeFileResult(file: RemovedImageFileResult): string {
  switch (file.status) {
    case 'deleted':
      return 'Archivo físico eliminado.';
    case 'already-absent':
      return 'El archivo físico ya no existía.';
    case 'not-applicable':
      return 'La imagen no tenía clave de almacenamiento; no se borró ningún archivo.';
    case 'preserved':
      return file.reason === 'shared-reference'
        ? `Archivo conservado: otra imagen usa la misma clave (${file.referencingImageIds.join(', ')}).`
        : 'Archivo conservado: la clave no es canónica para este producto e imagen.';
    case 'delete-failed':
      return `No se pudo borrar el archivo físico (${file.errorCode}). Puede quedar un huérfano y se requiere reconciliación administrativa.`;
    default:
      return 'Resultado físico desconocido.';
  }
}
