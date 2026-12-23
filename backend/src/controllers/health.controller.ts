import type { Request, Response } from 'express';
import type { HealthCheck } from '../services/health.service.js';

const startedAt = new Date();

export function getLiveness(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    service: 'techstore-ai-backend',
    version: '0.1.0',
    startedAt: startedAt.toISOString(),
    uptimeSeconds: Math.round(process.uptime())
  });
}

export function createReadinessHandler(check: HealthCheck) {
  return async (_req: Request, res: Response): Promise<void> => {
    const report = await check();
    res.status(report.status === 'ready' ? 200 : 503).json(report);
  };
}
