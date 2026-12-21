import type { ApiMeta, ApiSuccess } from '@landsadda/shared-types';
import type { Response } from 'express';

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
