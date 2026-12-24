import {
  createLocationSchema,
  locationLimitQuerySchema,
  locationListQuerySchema,
  updateLocationSchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { LocationService } from './locations.types';

function idOf(req: Request): string {
  return String(req.params.id ?? '');
}

export function createLocationsController(service: LocationService) {
  return {
    /** GET /locations */
    list: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = locationListQuerySchema.parse(req.query);
      const result = await service.listPublic(query);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /locations/featured */
    featured: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const { limit } = locationLimitQuerySchema.parse(req.query);
      sendSuccess(res, await service.listFeatured(limit));
    }),

    /** GET /locations/tree */
    tree: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getTree());
    }),

    /** GET /locations/id/:id */
    getManaged: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getManagedById(idOf(req)));
    }),

    /** GET /locations/:slug */
    getBySlug: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const slug = String(req.params.slug ?? '');
      sendSuccess(res, await service.getPublicBySlug(slug));
    }),

    /** POST /locations */
    create: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createLocationSchema.parse(req.body);
      sendSuccess(res, await service.createLocation(req.user!, input), 201);
    }),

    /** PATCH /locations/:id */
    update: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = updateLocationSchema.parse(req.body);
      sendSuccess(res, await service.updateLocation(req.user!, idOf(req), input));
    }),

    /** DELETE /locations/:id */
    remove: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.deleteLocation(req.user!, idOf(req)));
    }),
  };
}
