import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import { createSavedSearchesController } from './saved-searches.controller';
import type { SavedSearchService } from './saved-searches.types';

export interface SavedSearchesRouterDependencies {
  authenticate: RequestHandler;
}

export function createSavedSearchesRouter(
  service: SavedSearchService,
  deps: SavedSearchesRouterDependencies,
): Router {
  const router = Router();
  const controller = createSavedSearchesController(service);
  const canManage = requirePermission('saved_searches.manage');

  router.get('/', deps.authenticate, canManage, controller.list);
  router.post('/', deps.authenticate, canManage, controller.create);
  router.get('/:id/results', deps.authenticate, canManage, controller.results);
  router.get('/:id', deps.authenticate, canManage, controller.get);
  router.patch('/:id', deps.authenticate, canManage, controller.update);
  router.delete('/:id', deps.authenticate, canManage, controller.remove);

  return router;
}
