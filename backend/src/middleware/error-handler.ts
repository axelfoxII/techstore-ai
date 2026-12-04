import type { NextFunction, Request, Response } from 'express';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    status: 'error',
    code: 'NOT_FOUND',
    message: 'Recurso no encontrado.'
  });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const message =
    error instanceof Error ? error.message : 'Error interno no identificado.';

  console.error('[error]', message);

  res.status(500).json({
    status: 'error',
    code: 'INTERNAL_ERROR',
    message: 'Error interno del servidor.'
  });
}
