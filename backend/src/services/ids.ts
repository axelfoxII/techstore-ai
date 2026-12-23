import { randomUUID } from 'node:crypto';

/** Identificador interno opaco para usuarios. */
export function newUserId(): string {
  return `usr-${randomUUID()}`;
}

/** Identificador opaco para una imagen de producto. */
export function newImageId(): string {
  return `img-${randomUUID()}`;
}
