import type {
  ApiSuccess,
  LivenessPayload,
  PlatformHealthOverview,
  ReadinessResponse,
} from '@landsadda/shared-types';
import { appConfig } from '../../../config/env';

export const platformHealthQueryKey = ['platform-health'] as const;

interface JsonResult<T> {
  ok: boolean;
  body: T | null;
}

/**
 * Health checks must not throw for an offline API or a 503 readiness response.
 * The status card shows partial results instead of a generic error screen.
 */
async function fetchJson<T>(path: string): Promise<JsonResult<T>> {
  try {
    const response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    const body = (await response.json()) as T;

    return { ok: response.ok, body };
  } catch {
    return { ok: false, body: null };
  }
}

export async function fetchPlatformHealth(): Promise<PlatformHealthOverview> {
  const [live, ready] = await Promise.all([
    fetchJson<ApiSuccess<LivenessPayload>>('/health'),
    fetchJson<ReadinessResponse>('/health/ready'),
  ]);

  const liveness = live.body?.success && live.body.data ? live.body.data : null;
  const readiness = ready.body?.data ?? null;

  return {
    liveness,
    readiness,
    apiReachable: live.ok && liveness !== null,
    checkedAt: new Date().toISOString(),
  };
}
