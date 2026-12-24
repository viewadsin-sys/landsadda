import { searchAutocompleteQuerySchema } from '@landsadda/validation';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import type { SearchService } from './search.types';

export function createSearchController(service: SearchService) {
  return {
    /** GET /search/autocomplete */
    autocomplete: asyncHandler(async (req: Request, res: Response): Promise<void> => {
      const query = searchAutocompleteQuerySchema.parse(req.query);
      sendSuccess(res, await service.autocomplete(query));
    }),

    /** GET /search/filters */
    filters: asyncHandler(async (_req: Request, res: Response): Promise<void> => {
      sendSuccess(res, await service.getFilters());
    }),
  };
}
