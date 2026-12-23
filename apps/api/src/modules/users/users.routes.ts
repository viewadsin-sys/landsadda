import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import type { AuthService } from '../auth/auth.types';
import { createUsersController } from './users.controller';

export interface UsersRouterDependencies {
  authenticate: RequestHandler;
}

export function createUsersRouter(service: AuthService, deps: UsersRouterDependencies): Router {
  const router = Router();
  const controller = createUsersController(service);

  router.get('/me', deps.authenticate, requirePermission('profile.read'), controller.getMe);
  router.patch('/me', deps.authenticate, requirePermission('profile.update'), controller.updateMe);
  router.put(
    '/me/password',
    deps.authenticate,
    requirePermission('profile.update'),
    controller.changePassword,
  );

  return router;
}
