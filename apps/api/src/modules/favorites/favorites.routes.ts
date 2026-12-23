import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import { createFavoritesController } from './favorites.controller';
import type { FavoriteService } from './favorites.types';

export interface FavoritesRouterDependencies {
  authenticate: RequestHandler;
}

export function createFavoritesRouter(
  service: FavoriteService,
  deps: FavoritesRouterDependencies,
): Router {
  const router = Router();
  const controller = createFavoritesController(service);
  const canManage = requirePermission('favorites.manage');

  router.get('/', deps.authenticate, canManage, controller.list);
  router.post('/', deps.authenticate, canManage, controller.add);
  router.delete('/:propertyId', deps.authenticate, canManage, controller.remove);

  return router;
}
