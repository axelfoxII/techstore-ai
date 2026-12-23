import type { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function originOf(referer: string | undefined): string | undefined {
  if (!referer) {
    return undefined;
  }

  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}

/**
 * Validación de origen para operaciones mutantes autenticadas por cookie.
 * Si la solicitud trae `Origin` (o `Referer`), debe coincidir con el origen
 * permitido. Los clientes no navegador que no envían ninguno de los dos
 * quedan fuera de esta comprobación y se apoyan en `SameSite=Lax`.
 */
export function createOriginGuard(allowedOrigin: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!MUTATING_METHODS.has(req.method)) {
      next();
      return;
    }

    const candidate = req.get('origin') ?? originOf(req.get('referer'));

    if (candidate !== undefined && candidate !== allowedOrigin) {
      res.status(403).json({
        status: 'error',
        code: 'FORBIDDEN',
        message: 'Origen no permitido.'
      });
      return;
    }

    next();
  };
}
