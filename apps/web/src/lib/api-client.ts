import type {
  ApiFailure,
  ApiResponse,
  ApiSuccess,
  PaginationMeta,
} from '@landsadda/shared-types';
import { appConfig } from '../config/env';
import { getAccessToken } from '../features/auth/session';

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
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface ApiRequestOptions extends RequestInit {
  /** Do not attach the access token or try to refresh it. */
  skipAuth?: boolean;
  /** Do not retry after a token refresh. */
  skipAuthRetry?: boolean;
}

let serverApiBaseUrl: string | null = null;
let unauthorizedHandler: (() => Promise<boolean>) | null = null;

/** Sets the API origin used during server-side rendering. */
export function setServerApiBaseUrl(baseUrl: string | null): void {
  serverApiBaseUrl = baseUrl ? baseUrl.replace(/\/+$/, '') : null;
}

function resolveApiBaseUrl(): string {
  if (typeof window === 'undefined' && serverApiBaseUrl) {
    return serverApiBaseUrl;
  }

  return appConfig.apiBaseUrl;
}

/** Registers a callback that refreshes the session after a 401 response. */
export function setUnauthorizedHandler(handler: (() => Promise<boolean>) | null): void {
  unauthorizedHandler = handler;
}

function apiErrorFrom(response: Response, payload: unknown): ApiError {
  const failure = payload as Partial<ApiFailure>;
  return new ApiError(
    failure.error?.code ?? 'REQUEST_FAILED',
    failure.error?.message ?? 'The request failed.',
    response.status,
    failure.error?.details,
    failure.meta?.requestId,
  );
}

async function send(
  path: string,
  options: ApiRequestOptions,
  token: string | null,
): Promise<{ response: Response; payload: unknown }> {
  const {
    skipAuth: _skipAuth,
    skipAuthRetry: _skipAuthRetry,
    headers: inputHeaders,
    ...init
  } = options;
  void _skipAuth;
  void _skipAuthRetry;

  const url = `${resolveApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(inputHeaders);

  headers.set('Accept', 'application/json');

  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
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

  return { response, payload };
}

/** Calls the API and returns the full success envelope, including pagination metadata. */
export async function apiRequestEnvelope<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiSuccess<T>> {
  let token = options.skipAuth ? null : getAccessToken();
  let { response, payload } = await send(path, options, token);

  if (!response.ok && response.status === 401 && token && !options.skipAuthRetry && unauthorizedHandler) {
    const failure = payload as Partial<ApiFailure>;
    const code = failure.error?.code;

    if (code === 'INVALID_TOKEN' || code === 'TOKEN_EXPIRED' || code === 'UNAUTHORIZED') {
      const refreshed = await unauthorizedHandler();

      if (refreshed) {
        token = getAccessToken();
        ({ response, payload } = await send(path, options, token));
      }
    }
  }

  if (!response.ok) {
    throw apiErrorFrom(response, payload);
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

  return envelope;
}

/** Calls the API and unwraps the `data` field of the success envelope. */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const envelope = await apiRequestEnvelope<T>(path, options);
  return envelope.data;
}

export interface ApiListResult<T> {
  items: T[];
  pagination: PaginationMeta | null;
}

/** Calls a paginated list endpoint and keeps the pagination metadata. */
export async function apiList<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiListResult<T>> {
  const envelope = await apiRequestEnvelope<T[]>(path, options);
  return {
    items: envelope.data,
    pagination: envelope.meta.pagination ?? null,
  };
}
