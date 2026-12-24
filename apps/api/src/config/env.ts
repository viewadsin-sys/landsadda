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

const secretSchema = (name: string) =>
  z
    .string({ required_error: `${name} is required` })
    .min(32, `${name} must contain at least 32 characters`);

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
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  ENQUIRY_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(10 * 60 * 1000),
  ENQUIRY_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  ENQUIRY_DUPLICATE_WINDOW_MINUTES: z.coerce.number().int().min(1).max(1440).default(10),
  JWT_ACCESS_SECRET: secretSchema('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: secretSchema('JWT_REFRESH_SECRET'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  CLOUDINARY_CLOUD_NAME: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  CLOUDINARY_API_KEY: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  CLOUDINARY_API_SECRET: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
  CLOUDINARY_FOLDER: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_/-]+$/, 'CLOUDINARY_FOLDER may contain letters, numbers, _, / and - only')
      .default('landsadda'),
  ),
}).superRefine((value, ctx) => {
  const names = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const;
  const present = names.filter((name) => value[name] !== undefined);

  if (present.length > 0 && present.length < names.length) {
    const missing = names.find((name) => value[name] === undefined);
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [missing ?? 'CLOUDINARY_CLOUD_NAME'],
      message: 'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET together',
    });
  }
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
  AUTH_RATE_LIMIT_WINDOW_MS: raw.AUTH_RATE_LIMIT_WINDOW_MS,
  AUTH_RATE_LIMIT_MAX: raw.AUTH_RATE_LIMIT_MAX,
  ENQUIRY_RATE_LIMIT_WINDOW_MS: raw.ENQUIRY_RATE_LIMIT_WINDOW_MS,
  ENQUIRY_RATE_LIMIT_MAX: raw.ENQUIRY_RATE_LIMIT_MAX,
  ENQUIRY_DUPLICATE_WINDOW_MINUTES: raw.ENQUIRY_DUPLICATE_WINDOW_MINUTES,
  JWT_ACCESS_SECRET: raw.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: raw.JWT_REFRESH_SECRET,
  JWT_ACCESS_TTL_SECONDS: raw.JWT_ACCESS_TTL_SECONDS,
  JWT_REFRESH_TTL_DAYS: raw.JWT_REFRESH_TTL_DAYS,
  BCRYPT_ROUNDS: raw.BCRYPT_ROUNDS,
  OTP_TTL_SECONDS: raw.OTP_TTL_SECONDS,
  OTP_MAX_ATTEMPTS: raw.OTP_MAX_ATTEMPTS,
  /** Null when media uploads are not configured. */
  cloudinary:
    raw.CLOUDINARY_CLOUD_NAME && raw.CLOUDINARY_API_KEY && raw.CLOUDINARY_API_SECRET
      ? {
          cloudName: raw.CLOUDINARY_CLOUD_NAME,
          apiKey: raw.CLOUDINARY_API_KEY,
          apiSecret: raw.CLOUDINARY_API_SECRET,
          folder: raw.CLOUDINARY_FOLDER,
        }
      : null,
} as const;

export type Env = typeof env;
