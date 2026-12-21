import rateLimit from 'express-rate-limit';
import type { ApiFailure } from '@landsadda/shared-types';
import { env } from '../config/env';
import { buildMeta } from '../utils/api-response';

/**
 * Baseline API rate limit. Authentication endpoints will add stricter limits
 * in Sprint 2. Health endpoints are excluded so uptime monitors are not blocked.
 */
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'GET' && /\/health(?:\/ready)?$/.test(req.path),
  handler: (_req, res) => {
    const body: ApiFailure = {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
      },
      meta: buildMeta(res),
    };

    res.status(429).json(body);
  },
});
