import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { SERVICE_NAME, SERVICE_VERSION } from './config/app-info';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { apiRateLimiter } from './middleware/rate-limit';
import { requestContext, requestLogger } from './middleware/request-context';
import { createHealthRouter } from './modules/health/health.routes';
import { healthService } from './modules/health/health.service';
import type { HealthService } from './modules/health/health.types';
import { AppError } from './utils/app-error';
import { sendSuccess } from './utils/api-response';

export interface CreateAppOptions {
  /** Override health checks in tests. */
  healthService?: HealthService;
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

  // Versioned public health endpoints.
  app.use(`${env.API_PREFIX}/health`, healthRouter);
  // Stable unversioned aliases for load balancers and container health checks.
  app.use('/health', healthRouter);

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
