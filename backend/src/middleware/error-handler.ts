import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../errors.js';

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
  if (error instanceof multer.MulterError) {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen supera el tamaño máximo de 5 MB.'
        : 'La carga del archivo no es válida.';

    res.status(400).json({
      status: 'error',
      code: 'VALIDATION_ERROR',
      message
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      status: 'error',
      code: 'VALIDATION_ERROR',
      message: 'Los datos de la solicitud no son válidos.',
      details: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      }))
    });
    return;
  }

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      console.error('[error]', error.message);
    }

    res.status(error.statusCode).json({
      status: 'error',
      code: error.code,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {})
    });
    return;
  }

  console.error('[error]', error instanceof Error ? error.message : error);

  res.status(500).json({
    status: 'error',
    code: 'INTERNAL_ERROR',
    message: 'Error interno del servidor.'
  });
}
