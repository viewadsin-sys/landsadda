import type { LivenessPayload, ReadinessResponse } from '@landsadda/shared-types';
import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import { buildMeta, sendSuccess } from '../../utils/api-response';
import type { HealthService } from './health.types';

export function createHealthController(service: HealthService) {
  return {
    /** GET /health - liveness. Never touches external services. */
    getLiveness(_req: Request, res: Response): void {
      sendSuccess<LivenessPayload>(res, service.getLiveness());
    },

    /** GET /health/ready - readiness. Returns 503 when a required dependency is down. */
    getReadiness: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
      const data = await service.getReadiness();
      const isReady = data.status === 'ok';
      const body: ReadinessResponse = {
        success: isReady,
        data,
        meta: buildMeta(res),
      };

      res.status(isReady ? 200 : 503).json(body);
    }),
  };
}
