/**
 * Preferencia no sensible del login administrativo. Solo guarda el correo
 * electrónico cuando el administrador marca «Recuérdame». Nunca se almacenan
 * contraseñas, tokens ni secretos.
 */
export const REMEMBERED_EMAIL_KEY = 'techstore.admin.rememberedEmail.v1';

function resolveStorage(storage?: Storage): Storage | null {
  if (storage !== undefined) {
    return storage;
  }

  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readRememberedEmail(storage?: Storage): string | null {
  const target = resolveStorage(storage);

  if (target === null) {
    return null;
  }

  try {
    const value = target.getItem(REMEMBERED_EMAIL_KEY)?.trim() ?? '';
    return value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveRememberedEmail(email: string, storage?: Storage): void {
  const target = resolveStorage(storage);
  const value = email.trim();

  if (target === null || value.length === 0) {
    return;
  }

  try {
    target.setItem(REMEMBERED_EMAIL_KEY, value);
  } catch {
    // El almacenamiento puede estar deshabilitado; la preferencia es opcional.
  }
}

export function clearRememberedEmail(storage?: Storage): void {
  const target = resolveStorage(storage);

  if (target === null) {
    return;
  }

  try {
    target.removeItem(REMEMBERED_EMAIL_KEY);
  } catch {
    // Sin efecto si el almacenamiento no está disponible.
  }
}
