import { propertyViewSchema, recentlyViewedQuerySchema } from '@landsadda/validation';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { buildRequestContext } from '../auth/auth.controller';
import type { ViewService } from './views.types';

export function createViewsController(service: ViewService) {
  return {
    /** POST /properties/:id/views - anonymous or signed-in view tracking. */
    record: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = propertyViewSchema.parse(req.body ?? {});
      const result = await service.recordView(
        String(req.params.id ?? ''),
        input,
        buildRequestContext(req, res),
        req.user ?? null,
      );
      sendSuccess(res, result, 201);
    }),

    /** GET /users/me/recently-viewed */
    listRecentlyViewed: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { limit } = recentlyViewedQuerySchema.parse(req.query);
      sendSuccess(res, await service.listRecentlyViewed(req.user!, limit));
    }),
  };
}
