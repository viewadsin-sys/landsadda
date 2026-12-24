import { Router } from 'express';
import { createSearchController } from './search.controller';
import type { SearchService } from './search.types';

export function createSearchRouter(service: SearchService): Router {
  const router = Router();
  const controller = createSearchController(service);

  // Public search helpers. No authentication is needed.
  router.get('/autocomplete', controller.autocomplete);
  router.get('/filters', controller.filters);

  return router;
}
