import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import { createLocationsController } from './locations.controller';
import type { LocationService } from './locations.types';

export interface LocationsRouterDependencies {
  authenticate: RequestHandler;
}

export function createLocationsRouter(
  service: LocationService,
  deps: LocationsRouterDependencies,
): Router {
  const router = Router();
  const controller = createLocationsController(service);
  const canManage = requirePermission('taxonomies.manage');

  // Public read endpoints (active locations only).
  router.get('/', controller.list);
  router.get('/featured', controller.featured);
  router.get('/tree', controller.tree);
  router.get('/id/:id', deps.authenticate, canManage, controller.getManaged);
  router.get('/:slug', controller.getBySlug);

  // Management endpoints.
  router.post('/', deps.authenticate, canManage, controller.create);
  router.patch('/:id', deps.authenticate, canManage, controller.update);
  router.delete('/:id', deps.authenticate, canManage, controller.remove);

  return router;
}
