import type { ApiFailure, ApiResponse } from '@landsadda/shared-types';
import { appConfig } from '../config/env';

/** Error thrown by apiRequest for network, HTTP and envelope failures. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(
    code: string,
    message: string,
    status = 0,
    details?: unknown,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
  }
}

/**
 * Typed fetch wrapper for the LANDSADDA API.
 * - Adds the API base URL.
 * - Adds JSON headers when needed.
 * - Unwraps the { success, data, meta } success envelope.
 * - Converts failures into ApiError.
 *
 * Token handling (Authorization header and refresh) will be connected in Sprint 2.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { headers: inputHeaders, ...init } = options;
  const url = `${appConfig.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(inputHeaders);

  headers.set('Accept', 'application/json');

  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;

  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Could not reach the LANDSADDA API.');
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new ApiError(
      'INVALID_RESPONSE',
      'The API returned an unreadable response.',
      response.status,
    );
  }

  if (!response.ok) {
    const failure = payload as Partial<ApiFailure>;
    throw new ApiError(
      failure.error?.code ?? 'REQUEST_FAILED',
      failure.error?.message ?? 'The request failed.',
      response.status,
      failure.error?.details,
      failure.meta?.requestId,
    );
  }

  const envelope = payload as ApiResponse<T>;

  if (!envelope.success) {
    throw new ApiError(
      envelope.error.code,
      envelope.error.message,
      response.status,
      envelope.error.details,
      envelope.meta.requestId,
    );
  }

  return envelope.data;
}
