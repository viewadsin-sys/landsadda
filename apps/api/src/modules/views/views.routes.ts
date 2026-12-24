import { Router, type RequestHandler } from 'express';
import { createViewsController } from './views.controller';
import type { ViewService } from './views.types';

export interface ViewsRouterDependencies {
  authenticate: RequestHandler;
  optionalAuthenticate: RequestHandler;
}

/** Property view tracking: POST /properties/:id/views. */
export function createPropertyViewsRouter(
  service: ViewService,
  deps: Pick<ViewsRouterDependencies, 'optionalAuthenticate'>,
): Router {
  const router = Router();
  const controller = createViewsController(service);

  router.post('/:id/views', deps.optionalAuthenticate, controller.record);

  return router;
}

/** Recently viewed properties for the signed-in user: GET /users/me/recently-viewed. */
export function createRecentlyViewedRouter(
  service: ViewService,
  deps: Pick<ViewsRouterDependencies, 'authenticate'>,
): Router {
  const router = Router();
  const controller = createViewsController(service);

  router.get('/', deps.authenticate, controller.listRecentlyViewed);

  return router;
}
