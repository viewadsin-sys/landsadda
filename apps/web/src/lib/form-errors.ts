import { ApiError } from './api-client';

/** Reads field-level messages from an API validation error. */
export function fieldErrorsFrom(error: unknown): Record<string, string> {
  const result: Record<string, string> = {};

  if (error instanceof ApiError && Array.isArray(error.details)) {
    for (const item of error.details) {
      if (typeof item !== 'object' || item === null) continue;
      const entry = item as { path?: unknown; message?: unknown };
      if (typeof entry.path !== 'string' || typeof entry.message !== 'string') continue;
      const key = entry.path.split('.')[0] ?? '';
      if (key && !result[key]) result[key] = entry.message;
    }
  }

  return result;
}

/** Turns any error into a short message for a form alert. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) {
    if (error.code === 'NETWORK_ERROR') {
      return 'The API is not reachable right now. Check your connection and try again.';
    }
    return error.message;
  }

  return fallback;
}
