import type { ApiMeta, ApiSuccess, PaginationMeta } from '@landsadda/shared-types';
import type { Response } from 'express';

/** Builds the pagination block used in `meta.pagination` for list endpoints. */
export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}

/** Builds response metadata shared by every API response. */
export function buildMeta(res: Response, extra: Partial<ApiMeta> = {}): ApiMeta {
  return {
    requestId: res.locals.requestId ?? 'unknown',
    timestamp: new Date().toISOString(),
    ...extra,
  };
}

/** Sends the standard success envelope: { success, data, meta }. */
export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  extraMeta: Partial<ApiMeta> = {},
): void {
  const body: ApiSuccess<T> = {
    success: true,
    data,
    meta: buildMeta(res, extraMeta),
  };

  res.status(statusCode).json(body);
}
