import { checkRedisConnection } from '../../lib/redis';
import { prisma } from '../../lib/prisma';
import type { HealthDependencyChecker } from './health.types';

/** Real infrastructure probes used by the readiness endpoint. */
export const healthRepository: HealthDependencyChecker = {
  async checkDatabase(): Promise<void> {
    await prisma.$queryRaw`SELECT 1`;
  },

  checkRedis(): Promise<'up' | 'skipped'> {
    return checkRedisConnection();
  },
};
