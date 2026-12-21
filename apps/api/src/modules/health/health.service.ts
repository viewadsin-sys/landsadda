import type { DependencyHealth, LivenessPayload, ReadinessPayload } from '@landsadda/shared-types';
import { SERVICE_NAME, SERVICE_VERSION } from '../../config/app-info';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { healthRepository } from './health.repository';
import type { HealthDependencyChecker, HealthService } from './health.types';

function elapsedMs(startedAt: bigint): number {
  return Math.round((Number(process.hrtime.bigint() - startedAt) / 1e6) * 100) / 100;
}

function nowIso(): string {
  return new Date().toISOString();
}

async function checkDatabase(
  checker: HealthDependencyChecker,
): Promise<DependencyHealth> {
  const startedAt = process.hrtime.bigint();

  try {
    await checker.checkDatabase();
    return { status: 'up', latencyMs: elapsedMs(startedAt) };
  } catch (error) {
    logger.warn({ err: error }, 'Readiness check failed: database');
    return { status: 'down', latencyMs: elapsedMs(startedAt) };
  }
}

async function checkRedis(checker: HealthDependencyChecker): Promise<DependencyHealth> {
  const startedAt = process.hrtime.bigint();

  try {
    const outcome = await checker.checkRedis();

    if (outcome === 'skipped') {
      return { status: 'skipped', latencyMs: null };
    }

    return { status: 'up', latencyMs: elapsedMs(startedAt) };
  } catch (error) {
    logger.warn({ err: error }, 'Readiness check failed: redis');
    return { status: 'down', latencyMs: elapsedMs(startedAt) };
  }
}

export function createHealthService(
  checker: HealthDependencyChecker = healthRepository,
): HealthService {
  return {
    getLiveness(): LivenessPayload {
      return {
        status: 'ok',
        service: SERVICE_NAME,
        version: SERVICE_VERSION,
        environment: env.NODE_ENV,
        timestamp: nowIso(),
        uptimeSeconds: Math.floor(process.uptime()),
      };
    },

    async getReadiness(): Promise<ReadinessPayload> {
      const [database, redis] = await Promise.all([
        checkDatabase(checker),
        checkRedis(checker),
      ]);

      // MySQL is required. Redis is required only when it is configured; a
      // missing REDIS_URL reports "skipped" and does not block readiness.
      const isReady = database.status === 'up' && redis.status !== 'down';

      return {
        status: isReady ? 'ok' : 'not_ready',
        version: SERVICE_VERSION,
        timestamp: nowIso(),
        uptimeSeconds: Math.floor(process.uptime()),
        checks: { database, redis },
      };
    },
  };
}

/** Default service wired to the real Prisma and Redis clients. */
export const healthService: HealthService = createHealthService();
