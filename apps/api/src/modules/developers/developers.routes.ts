import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import { createDevelopersController } from './developers.controller';
import type { DeveloperService } from './developers.types';

export interface DevelopersRouterDependencies {
  authenticate: RequestHandler;
}

export function createDevelopersRouter(
  service: DeveloperService,
  deps: DevelopersRouterDependencies,
): Router {
  const router = Router();
  const controller = createDevelopersController(service);
  const canManage = requirePermission('taxonomies.manage');

  // Public read endpoints (active developers only).
  router.get('/', controller.list);
  router.get('/id/:id', deps.authenticate, canManage, controller.getManaged);
  router.get('/:slug', controller.getBySlug);

  // Management endpoints.
  router.post('/', deps.authenticate, canManage, controller.create);
  router.patch('/:id', deps.authenticate, canManage, controller.update);
  router.delete('/:id', deps.authenticate, canManage, controller.remove);

  return router;
}
