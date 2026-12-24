import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import { createLeadsController } from './leads.controller';
import type { LeadService } from './leads.types';

export interface LeadsRouterDependencies {
  authenticate: RequestHandler;
}

/** Admin lead management: /admin/leads. */
export function createAdminLeadsRouter(
  service: LeadService,
  deps: LeadsRouterDependencies,
): Router {
  const router = Router();
  const controller = createLeadsController(service);
  const canRead = requirePermission('leads.read');
  const canUpdate = requirePermission('leads.update');

  router.get('/', deps.authenticate, canRead, controller.listAdmin);
  router.get('/:id', deps.authenticate, canRead, controller.getAdmin);
  router.patch('/:id/status', deps.authenticate, canUpdate, controller.changeStatus);
  router.post('/:id/activities', deps.authenticate, canUpdate, controller.addAdminActivity);

  return router;
}

/** Agent lead workspace: /agent/leads. Agents see and update only their own leads. */
export function createAgentLeadsRouter(
  service: LeadService,
  deps: LeadsRouterDependencies,
): Router {
  const router = Router();
  const controller = createLeadsController(service);
  const canRead = requirePermission('leads.read.assigned');
  const canUpdate = requirePermission('leads.update.assigned');

  router.get('/', deps.authenticate, canRead, controller.listAgent);
  router.get('/:id', deps.authenticate, canRead, controller.getAgent);
  router.post('/:id/activities', deps.authenticate, canUpdate, controller.addAgentActivity);

  return router;
}
