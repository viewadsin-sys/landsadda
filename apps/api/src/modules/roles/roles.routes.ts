import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import type { AuthService } from '../auth/auth.types';
import { createRolesController } from './roles.controller';

export interface RolesRouterDependencies {
  authenticate: RequestHandler;
}

export function createRolesRouter(service: AuthService, deps: RolesRouterDependencies): Router {
  const router = Router();
  const controller = createRolesController(service);

  router.get('/', deps.authenticate, requirePermission('roles.manage'), controller.list);

  return router;
}
