import { addFavoriteSchema, favoriteListQuerySchema } from '@landsadda/validation';
import type { Request, Response } from 'express';
import { buildPaginationMeta, sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { FavoriteService } from './favorites.types';

export function createFavoritesController(service: FavoriteService) {
  return {
    /** GET /users/me/favorites */
    list: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = favoriteListQuerySchema.parse(req.query);
      const result = await service.list(req.user!, query.page, query.limit);
      sendSuccess(res, result.items, 200, {
        pagination: buildPaginationMeta(result.page, result.limit, result.total),
      });
    }),

    /** POST /users/me/favorites */
    add: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const input = addFavoriteSchema.parse(req.body);
      const result = await service.add(req.user!, input.propertyId);
      sendSuccess(res, result, result.created ? 201 : 200);
    }),

    /** DELETE /users/me/favorites/:propertyId */
    remove: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const propertyId = String(req.params.propertyId ?? '');
      sendSuccess(res, await service.remove(req.user!, propertyId));
    }),
  };
}
