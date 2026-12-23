import { Router } from 'express';
import {
  createReadinessHandler,
  getLiveness
} from '../controllers/health.controller.js';
import type { HealthCheck } from '../services/health.service.js';

export function createHealthRouter(check: HealthCheck): Router {
  const router = Router();

  router.get('/', getLiveness);
  router.get('/ready', createReadinessHandler(check));

  return router;
}
