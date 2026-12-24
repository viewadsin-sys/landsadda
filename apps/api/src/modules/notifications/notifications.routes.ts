import { Router, type RequestHandler } from 'express';
import { createNotificationsController } from './notifications.controller';
import type { NotificationService } from './notifications.types';

export interface NotificationsRouterDependencies {
  authenticate: RequestHandler;
}

/** Signed-in user's notification inbox: /users/me/notifications. */
export function createNotificationsRouter(
  service: NotificationService,
  deps: NotificationsRouterDependencies,
): Router {
  const router = Router();
  const controller = createNotificationsController(service);

  router.get('/', deps.authenticate, controller.list);
  router.post('/read-all', deps.authenticate, controller.markAllRead);
  router.patch('/:id/read', deps.authenticate, controller.markRead);

  return router;
}
