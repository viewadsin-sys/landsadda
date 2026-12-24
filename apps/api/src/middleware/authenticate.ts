import type { RequestHandler } from 'express';
import { hasPermission } from '../modules/auth/auth.permissions';
import type { AuthService } from '../modules/auth/auth.types';
import { AppError } from '../utils/app-error';
import { asyncHandler } from '../utils/async-handler';

/**
 * Verifies the Bearer access token, reloads the user and attaches the
 * principal to `req.user`. Permissions always come from the current database
 * state, so role changes apply without waiting for the token to expire.
 */
export function createAuthenticate(service: AuthService): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    const header = req.header('authorization');

    if (!header) {
      throw AppError.unauthorized();
    }

    const [scheme, token] = header.split(' ');

    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Use a Bearer access token.');
    }

    const { userId } = service.verifyAccessToken(token);
    const user = await service.getAuthenticatedUser(userId);

    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
    }

    req.user = user;
    next();
  });
}

/**
 * Like `createAuthenticate`, but lets requests without an Authorization header
 * continue as anonymous. A provided header must still be valid.
 */
export function createOptionalAuthenticate(service: AuthService): RequestHandler {
  const authenticate = createAuthenticate(service);

  return (req, res, next) => {
    if (!req.header('authorization')) {
      next();
      return;
    }

    void authenticate(req, res, next);
  };
}

/** Requires the authenticated user to hold a permission. Use after `authenticate`. */
export function requirePermission(permission: string): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(AppError.unauthorized());
      return;
    }

    if (!hasPermission(req.user, permission)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.'));
      return;
    }

    next();
  };
}
