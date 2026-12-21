import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

/**
 * Load the monorepo .env when running locally.
 * - `pnpm --filter @landsadda/api dev` runs from apps/api, so the root file is ../../.env.
 * - Tests set their own environment and skip file loading.
 * - Docker and production inject real environment variables directly.
 */
function loadLocalEnvFiles(): void {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const candidates = [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      loadDotenv({ path: candidate, override: false });
    }
  }
}

loadLocalEnvFiles();

const emptyToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_PREFIX: z
    .string()
    .regex(/^\/api\/v\d+$/, 'API_PREFIX must look like /api/v1')
    .default('/api/v1'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  REDIS_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fieldErrors = parsed.error.flatten().fieldErrors;
  // Never print values here because environment files contain credentials.
  console.error('Invalid API environment configuration:', fieldErrors);
  throw new Error('Invalid API environment configuration. Check the API field errors above.');
}

const raw = parsed.data;

export const env = {
  NODE_ENV: raw.NODE_ENV,
  isProduction: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  API_PORT: raw.API_PORT,
  API_PREFIX: raw.API_PREFIX,
  DATABASE_URL: raw.DATABASE_URL,
  REDIS_URL: raw.REDIS_URL ?? null,
  CORS_ORIGINS: raw.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  LOG_LEVEL: raw.LOG_LEVEL,
  RATE_LIMIT_WINDOW_MS: raw.RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_MAX: raw.RATE_LIMIT_MAX,
} as const;

export type Env = typeof env;
