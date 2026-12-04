import type { Request, Response } from 'express';

const startedAt = new Date();

export function getHealth(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    service: 'techstore-ai-backend',
    version: '0.1.0',
    startedAt: startedAt.toISOString(),
    uptimeSeconds: Math.round(process.uptime())
  });
}
