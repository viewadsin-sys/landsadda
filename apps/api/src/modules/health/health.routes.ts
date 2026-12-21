import { Router } from 'express';
import { createHealthController } from './health.controller';
import type { HealthService } from './health.types';

export function createHealthRouter(service: HealthService): Router {
  const router = Router();
  const controller = createHealthController(service);

  router.get('/', controller.getLiveness);
  router.get('/ready', controller.getReadiness);

  return router;
}
