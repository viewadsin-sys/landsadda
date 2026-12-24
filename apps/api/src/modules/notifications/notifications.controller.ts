import { notificationListQuerySchema } from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { NotificationService } from './notifications.types';

export function createNotificationsController(service: NotificationService) {
  return {
    /** GET /users/me/notifications */
    list: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = notificationListQuerySchema.parse(req.query);
      const result = await service.list(req.user!, query);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** PATCH /users/me/notifications/:id/read */
    markRead: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.markRead(req.user!, String(req.params.id ?? '')));
    }),

    /** POST /users/me/notifications/read-all */
    markAllRead: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.markAllRead(req.user!));
    }),
  };
}
