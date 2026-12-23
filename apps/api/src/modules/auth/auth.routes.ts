import { Router, type RequestHandler } from 'express';
import { createAuthController } from './auth.controller';
import type { AuthService } from './auth.types';

export interface AuthRouterDependencies {
  authenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

export function createAuthRouter(service: AuthService, deps: AuthRouterDependencies): Router {
  const router = Router();
  const controller = createAuthController(service);

  router.post('/register', deps.rateLimiter, controller.register);
  router.post('/login', deps.rateLimiter, controller.login);
  router.post('/refresh', deps.rateLimiter, controller.refresh);
  router.post('/logout', deps.rateLimiter, controller.logout);
  router.get('/me', deps.authenticate, controller.me);

  return router;
}
