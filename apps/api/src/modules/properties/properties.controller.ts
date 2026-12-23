import {
  assignPropertySchema,
  createPropertySchema,
  propertyLimitQuerySchema,
  propertyListQuerySchema,
  propertyStatusActionSchema,
  rejectPropertySchema,
  updatePropertySchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { PropertyService } from './properties.types';

function idOf(req: Request): string {
  return String(req.params.id ?? '');
}

export function createPropertiesController(service: PropertyService) {
  return {
    /** GET /properties - public list of published properties. */
    list: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = propertyListQuerySchema.parse(req.query);
      const result = await service.listPublic(query);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /properties/featured */
    featured: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { limit } = propertyLimitQuerySchema.parse(req.query);
      sendSuccess(res, await service.listFeatured(limit));
    }),

    /** GET /properties/latest */
    latest: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { limit } = propertyLimitQuerySchema.parse(req.query);
      sendSuccess(res, await service.listLatest(limit));
    }),

    /** GET /properties/id/:id - authenticated management view. */
    getManaged: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getManagedProperty(req.user!, idOf(req)));
    }),

    /** GET /properties/:slug - public published property detail. */
    getBySlug: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const slug = String(req.params.slug ?? '');
      sendSuccess(res, await service.getPublicBySlug(slug));
    }),

    /** POST /properties */
    create: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createPropertySchema.parse(req.body);
      sendSuccess(res, await service.createProperty(req.user!, input), 201);
    }),

    /** PATCH /properties/:id */
    update: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = updatePropertySchema.parse(req.body);
      sendSuccess(res, await service.updateProperty(req.user!, idOf(req), input));
    }),

    /** DELETE /properties/:id - soft delete. */
    remove: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.deleteProperty(req.user!, idOf(req)));
    }),

    /** POST /properties/:id/submit */
    submit: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.submitProperty(req.user!, idOf(req)));
    }),

    /** POST /properties/:id/approve */
    approve: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.approveProperty(req.user!, idOf(req)));
    }),

    /** POST /properties/:id/reject */
    reject: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { reason } = rejectPropertySchema.parse(req.body);
      sendSuccess(res, await service.rejectProperty(req.user!, idOf(req), reason));
    }),

    /** POST /properties/:id/publish */
    publish: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.publishProperty(req.user!, idOf(req)));
    }),

    /** POST /properties/:id/status */
    changeStatus: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { status } = propertyStatusActionSchema.parse(req.body);
      sendSuccess(res, await service.changeStatus(req.user!, idOf(req), status));
    }),

    /** POST /properties/:id/assign */
    assign: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { agentId } = assignPropertySchema.parse(req.body);
      sendSuccess(res, await service.assignAgent(req.user!, idOf(req), agentId));
    }),
  };
}
