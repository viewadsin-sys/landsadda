import {
  createDeveloperSchema,
  developerListQuerySchema,
  updateDeveloperSchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { DeveloperService } from './developers.types';

function idOf(req: Request): string {
  return String(req.params.id ?? '');
}

export function createDevelopersController(service: DeveloperService) {
  return {
    /** GET /developers */
    list: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = developerListQuerySchema.parse(req.query);
      const result = await service.listPublic(query);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** GET /developers/id/:id */
    getManaged: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getManagedById(idOf(req)));
    }),

    /** GET /developers/:slug */
    getBySlug: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const slug = String(req.params.slug ?? '');
      sendSuccess(res, await service.getPublicBySlug(slug));
    }),

    /** POST /developers */
    create: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createDeveloperSchema.parse(req.body);
      sendSuccess(res, await service.createDeveloper(req.user!, input), 201);
    }),

    /** PATCH /developers/:id */
    update: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = updateDeveloperSchema.parse(req.body);
      sendSuccess(res, await service.updateDeveloper(req.user!, idOf(req), input));
    }),

    /** DELETE /developers/:id */
    remove: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.deleteDeveloper(req.user!, idOf(req)));
    }),
  };
}
