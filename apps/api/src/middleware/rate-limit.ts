import type { ApiFailure } from '@landsadda/shared-types';
import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { buildMeta } from '../utils/api-response';

function rateLimitHandler(_req: Request, res: Response): void {
  const body: ApiFailure = {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
    },
    meta: buildMeta(res),
  };

  res.status(429).json(body);
}

/**
 * Baseline API rate limit. Authentication routes use a stricter limiter below.
 * Health endpoints are excluded so uptime monitors are not blocked.
 */
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'GET' && /\/health(?:\/ready)?$/.test(req.path),
  handler: rateLimitHandler,
});

/**
 * Stricter limit for credential endpoints (register, login, refresh, logout).
 * One limiter instance is created per app so tests can raise the limit.
 */
export function createAuthRateLimiter() {
  return rateLimit({
    windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
    limit: env.AUTH_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler,
  });
}

/** Stricter per-IP limit for the public enquiry form. */
export function createEnquiryRateLimiter() {
  return rateLimit({
    windowMs: env.ENQUIRY_RATE_LIMIT_WINDOW_MS,
    limit: env.ENQUIRY_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimitHandler,
  });
}
