import type { LivenessPayload, ReadinessPayload } from '@landsadda/shared-types';

/**
 * Low-level dependency checks. Injected into the service so tests can run
 * without a live MySQL or Redis instance.
 */
export interface HealthDependencyChecker {
  checkDatabase(): Promise<void>;
  checkRedis(): Promise<'up' | 'skipped'>;
}

export interface HealthService {
  getLiveness(): LivenessPayload;
  getReadiness(): Promise<ReadinessPayload>;
}
