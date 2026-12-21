import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../config/logger';

let client: Redis | null = null;

/**
 * Redis is optional in local development. When REDIS_URL is absent, callers get
 * null and readiness reports the cache as "skipped".
 */
export function getRedisClient(): Redis | null {
  if (!env.REDIS_URL) {
    return null;
  }

  if (!client) {
    client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      retryStrategy: (attempt) => Math.min(attempt * 250, 3000),
    });

    client.on('error', (error) => {
      // ioredis emits connection errors as events. Log them without crashing.
      logger.warn({ err: error }, 'Redis connection error');
    });
  }

  return client;
}

export async function checkRedisConnection(): Promise<'up' | 'skipped'> {
  const redis = getRedisClient();

  if (!redis) {
    return 'skipped';
  }

  if (redis.status === 'wait') {
    await redis.connect();
  }

  const response = await redis.ping();

  if (response !== 'PONG') {
    throw new Error('Unexpected response from Redis PING');
  }

  return 'up';
}

export async function closeRedis(): Promise<void> {
  if (!client) {
    return;
  }

  const current = client;
  client = null;

  try {
    if (current.status === 'ready') {
      await current.quit();
    } else {
      current.disconnect();
    }
  } catch (error) {
    logger.warn({ err: error }, 'Redis did not close cleanly');
    current.disconnect();
  }
}
