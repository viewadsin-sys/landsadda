import { Router, type RequestHandler } from 'express';
import { requirePermission } from '../../middleware/authenticate';
import { createEnquiriesController } from './enquiries.controller';
import type { EnquiryService, LeadService } from './leads.types';

export interface EnquiriesRouterDependencies {
  authenticate: RequestHandler;
  optionalAuthenticate: RequestHandler;
  rateLimiter: RequestHandler;
}

/** Public enquiry form: POST /enquiries. */
export function createEnquiriesRouter(
  enquiryService: EnquiryService,
  leadService: LeadService,
  deps: EnquiriesRouterDependencies,
): Router {
  const router = Router();
  const controller = createEnquiriesController(enquiryService, leadService);

  router.post('/', deps.rateLimiter, deps.optionalAuthenticate, controller.create);

  return router;
}

/** Signed-in visitor's own enquiries: GET /users/me/enquiries. */
export function createUserEnquiriesRouter(
  enquiryService: EnquiryService,
  leadService: LeadService,
  deps: { authenticate: RequestHandler },
): Router {
  const router = Router();
  const controller = createEnquiriesController(enquiryService, leadService);

  router.get('/', deps.authenticate, controller.listOwn);

  return router;
}

/** Admin enquiry views and lead assignment: /admin/enquiries. */
export function createAdminEnquiriesRouter(
  enquiryService: EnquiryService,
  leadService: LeadService,
  deps: { authenticate: RequestHandler },
): Router {
  const router = Router();
  const controller = createEnquiriesController(enquiryService, leadService);
  const canRead = requirePermission('leads.read');

  router.get('/', deps.authenticate, canRead, controller.listAdmin);
  router.get('/:id', deps.authenticate, canRead, controller.getAdmin);
  router.post(
    '/:id/assign',
    deps.authenticate,
    requirePermission('leads.assign'),
    controller.assign,
  );

  return router;
}
