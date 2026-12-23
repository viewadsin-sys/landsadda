import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import type { PropertyService } from './properties.types';
import { createPropertiesController } from './properties.controller';

export interface PropertiesRouterDependencies {
  authenticate: RequestHandler;
}

export function createPropertiesRouter(
  service: PropertyService,
  deps: PropertiesRouterDependencies,
): Router {
  const router = Router();
  const controller = createPropertiesController(service);

  // Public read endpoints (published properties only).
  router.get('/', controller.list);
  router.get('/featured', controller.featured);
  router.get('/latest', controller.latest);
  router.get('/id/:id', deps.authenticate, controller.getManaged);
  router.get('/:slug', controller.getBySlug);

  // Management endpoints.
  router.post('/', deps.authenticate, requirePermission('properties.create'), controller.create);
  router.patch('/:id', deps.authenticate, controller.update);
  router.delete(
    '/:id',
    deps.authenticate,
    requirePermission('properties.delete'),
    controller.remove,
  );
  router.post('/:id/submit', deps.authenticate, controller.submit);
  router.post(
    '/:id/approve',
    deps.authenticate,
    requirePermission('properties.approve'),
    controller.approve,
  );
  router.post(
    '/:id/reject',
    deps.authenticate,
    requirePermission('properties.approve'),
    controller.reject,
  );
  router.post(
    '/:id/publish',
    deps.authenticate,
    requirePermission('properties.publish'),
    controller.publish,
  );
  router.post(
    '/:id/status',
    deps.authenticate,
    requirePermission('properties.update'),
    controller.changeStatus,
  );
  router.post(
    '/:id/assign',
    deps.authenticate,
    requirePermission('properties.update'),
    controller.assign,
  );

  return router;
}
