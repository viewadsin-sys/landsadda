import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { SERVICE_NAME, SERVICE_VERSION } from './config/app-info';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createAuthenticate } from './middleware/authenticate';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { apiRateLimiter, createAuthRateLimiter } from './middleware/rate-limit';
import { requestContext, requestLogger } from './middleware/request-context';
import { createPrismaAuthRepository } from './modules/auth/auth.repository';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createAuthService } from './modules/auth/auth.service';
import type { AuthService } from './modules/auth/auth.types';
import { createHealthRouter } from './modules/health/health.routes';
import { healthService } from './modules/health/health.service';
import type { HealthService } from './modules/health/health.types';
import { createPrismaPropertyRepository } from './modules/properties/properties.repository';
import { createPropertiesRouter } from './modules/properties/properties.routes';
import { createPropertyService } from './modules/properties/properties.service';
import type { PropertyService } from './modules/properties/properties.types';
import { createRolesRouter } from './modules/roles/roles.routes';
import { createUsersRouter } from './modules/users/users.routes';
import { AppError } from './utils/app-error';
import { sendSuccess } from './utils/api-response';

export interface CreateAppOptions {
  /** Override health checks in tests. */
  healthService?: HealthService;
  /** Override the identity service in tests. */
  authService?: AuthService;
  /** Override the property service in tests. */
  propertyService?: PropertyService;
}

/** Builds the default identity service wired to MySQL through Prisma. */
function buildDefaultAuthService(): AuthService {
  return createAuthService({
    repository: createPrismaAuthRepository(prisma),
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
    refreshTtlDays: env.JWT_REFRESH_TTL_DAYS,
    bcryptRounds: env.BCRYPT_ROUNDS,
    otpTtlSeconds: env.OTP_TTL_SECONDS,
    otpMaxAttempts: env.OTP_MAX_ATTEMPTS,
    // No email or SMS provider is connected yet. Development returns the
    // generated code as devCode so local testing works end to end.
    exposeDevCodes: !env.isProduction,
  });
}

/** Builds the default property service wired to MySQL through Prisma. */
function buildDefaultPropertyService(): PropertyService {
  return createPropertyService({
    repository: createPrismaPropertyRepository(prisma),
  });
}

/**
 * Builds the Express application without opening a port, which keeps the app
 * easy to test with supertest and to reuse from the HTTP server entry point.
 */
export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  // The API runs behind one reverse proxy (Vite in development, Nginx in Docker).
  app.set('trust proxy', 1);

  app.use(requestContext);
  app.use(requestLogger);

  app.use(
    helmet({
      // Images will be served from Cloudinary in a later sprint.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        // Same-origin requests and server-to-server calls have no Origin header.
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }

        callback(
          new AppError(403, 'CORS_ORIGIN_DENIED', 'This origin is not allowed to call the API.'),
        );
      },
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api', apiRateLimiter);

  const healthRouter = createHealthRouter(options.healthService ?? healthService);
  const authService = options.authService ?? buildDefaultAuthService();
  const propertyService = options.propertyService ?? buildDefaultPropertyService();
  const authenticate = createAuthenticate(authService);

  // Versioned public health endpoints.
  app.use(`${env.API_PREFIX}/health`, healthRouter);
  // Stable unversioned aliases for load balancers and container health checks.
  app.use('/health', healthRouter);

  app.use(
    `${env.API_PREFIX}/auth`,
    createAuthRouter(authService, { authenticate, rateLimiter: createAuthRateLimiter() }),
  );
  app.use(`${env.API_PREFIX}/users`, createUsersRouter(authService, { authenticate }));
  app.use(`${env.API_PREFIX}/roles`, createRolesRouter(authService, { authenticate }));
  app.use(
    `${env.API_PREFIX}/properties`,
    createPropertiesRouter(propertyService, { authenticate }),
  );

  app.get('/', (_req, res) => {
    sendSuccess(res, {
      name: SERVICE_NAME,
      version: SERVICE_VERSION,
      health: `${env.API_PREFIX}/health`,
      readiness: `${env.API_PREFIX}/health/ready`,
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
