import {
  createSavedSearchSchema,
  savedSearchListQuerySchema,
  savedSearchResultsQuerySchema,
  updateSavedSearchSchema,
} from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { SavedSearchService } from './saved-searches.types';

function idOf(req: Request): string {
  return String(req.params.id ?? '');
}

export function createSavedSearchesController(service: SavedSearchService) {
  return {
    /** GET /users/me/saved-searches */
    list: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = savedSearchListQuerySchema.parse(req.query);
      const result = await service.list(req.user!, query.page, query.limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** POST /users/me/saved-searches */
    create: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = createSavedSearchSchema.parse(req.body);
      sendSuccess(res, await service.create(req.user!, input), 201);
    }),

    /** GET /users/me/saved-searches/:id */
    get: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.get(req.user!, idOf(req)));
    }),

    /** PATCH /users/me/saved-searches/:id */
    update: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = updateSavedSearchSchema.parse(req.body);
      sendSuccess(res, await service.update(req.user!, idOf(req), input));
    }),

    /** DELETE /users/me/saved-searches/:id */
    remove: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.remove(req.user!, idOf(req)));
    }),

    /** GET /users/me/saved-searches/:id/results */
    results: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = savedSearchResultsQuerySchema.parse(req.query);
      const result = await service.run(req.user!, idOf(req), query.page, query.limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),
  };
}
