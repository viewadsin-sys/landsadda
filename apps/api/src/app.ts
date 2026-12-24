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
import { createPrismaDeveloperRepository } from './modules/developers/developers.repository';
import { createDevelopersRouter } from './modules/developers/developers.routes';
import { createDeveloperService } from './modules/developers/developers.service';
import type { DeveloperService } from './modules/developers/developers.types';
import { createPrismaFavoriteRepository } from './modules/favorites/favorites.repository';
import { createFavoritesRouter } from './modules/favorites/favorites.routes';
import { createFavoriteService } from './modules/favorites/favorites.service';
import type { FavoriteService } from './modules/favorites/favorites.types';
import { createHealthRouter } from './modules/health/health.routes';
import { createPrismaLocationRepository } from './modules/locations/locations.repository';
import { createLocationsRouter } from './modules/locations/locations.routes';
import { createLocationService } from './modules/locations/locations.service';
import type { LocationService } from './modules/locations/locations.types';
import { healthService } from './modules/health/health.service';
import type { HealthService } from './modules/health/health.types';
import { createCloudinaryStorage } from './modules/media/cloudinary.storage';
import { createPrismaMediaRepository } from './modules/media/media.repository';
import { createMediaRouter } from './modules/media/media.routes';
import { createMediaService } from './modules/media/media.service';
import type { MediaService } from './modules/media/media.types';
import { createPrismaPropertyRepository } from './modules/properties/properties.repository';
import { createPropertiesRouter } from './modules/properties/properties.routes';
import { createPropertyService } from './modules/properties/properties.service';
import type { PropertyService } from './modules/properties/properties.types';
import { createRolesRouter } from './modules/roles/roles.routes';
import { createPrismaSavedSearchRepository } from './modules/saved-searches/saved-searches.repository';
import { createSavedSearchesRouter } from './modules/saved-searches/saved-searches.routes';
import { createSavedSearchService } from './modules/saved-searches/saved-searches.service';
import type { SavedSearchService } from './modules/saved-searches/saved-searches.types';
import { createSearchRouter } from './modules/search/search.routes';
import { createSearchService } from './modules/search/search.service';
import type { SearchService } from './modules/search/search.types';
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
  /** Override the media service in tests. */
  mediaService?: MediaService;
  /** Override the favorites service in tests. */
  favoriteService?: FavoriteService;
  /** Override the saved searches service in tests. */
  savedSearchService?: SavedSearchService;
  /** Override the locations service in tests. */
  locationService?: LocationService;
  /** Override the developers service in tests. */
  developerService?: DeveloperService;
  /** Override the search service in tests. */
  searchService?: SearchService;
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
  const propertyRepository = createPrismaPropertyRepository(prisma);
  const propertyService =
    options.propertyService ?? createPropertyService({ repository: propertyRepository });
  const mediaService =
    options.mediaService ??
    createMediaService({
      propertyRepository,
      repository: createPrismaMediaRepository(prisma),
      storage: env.cloudinary ? createCloudinaryStorage(env.cloudinary) : null,
    });
  const favoriteService =
    options.favoriteService ??
    createFavoriteService({
      repository: createPrismaFavoriteRepository(prisma),
      propertyRepository,
    });
  const savedSearchService =
    options.savedSearchService ??
    createSavedSearchService({
      repository: createPrismaSavedSearchRepository(prisma),
      propertyService,
    });
  const locationRepository = createPrismaLocationRepository(prisma);
  const locationService =
    options.locationService ?? createLocationService({ repository: locationRepository });
  const developerService =
    options.developerService ??
    createDeveloperService({ repository: createPrismaDeveloperRepository(prisma) });
  const searchService =
    options.searchService ?? createSearchService({ propertyRepository, locationRepository });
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
  app.use(
    `${env.API_PREFIX}/users/me/favorites`,
    createFavoritesRouter(favoriteService, { authenticate }),
  );
  app.use(
    `${env.API_PREFIX}/users/me/saved-searches`,
    createSavedSearchesRouter(savedSearchService, { authenticate }),
  );
  app.use(`${env.API_PREFIX}/roles`, createRolesRouter(authService, { authenticate }));
  app.use(`${env.API_PREFIX}/locations`, createLocationsRouter(locationService, { authenticate }));
  app.use(`${env.API_PREFIX}/developers`, createDevelopersRouter(developerService, { authenticate }));
  app.use(`${env.API_PREFIX}/search`, createSearchRouter(searchService));
  // Media routes share the /properties prefix and must be mounted before the
  // property router so /properties/:id/documents is not read as a slug.
  app.use(`${env.API_PREFIX}/properties`, createMediaRouter(mediaService, { authenticate }));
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
