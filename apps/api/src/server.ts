import { createServer } from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './lib/prisma';
import { closeRedis } from './lib/redis';

function start(): void {
  const app = createApp();
  const server = createServer(app);
  let isShuttingDown = false;

  server.listen(env.API_PORT, '0.0.0.0', () => {
    logger.info(
      {
        port: env.API_PORT,
        environment: env.NODE_ENV,
        apiPrefix: env.API_PREFIX,
        corsOrigins: env.CORS_ORIGINS,
        redisConfigured: env.REDIS_URL !== null,
      },
      'LANDSADDA API is listening',
    );
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    logger.info({ signal }, 'Shutdown requested. Closing HTTP server.');

    const forceExit = setTimeout(() => {
      logger.error('Shutdown timed out after 10 seconds. Forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close((closeError) => {
      void (async () => {
        try {
          await prisma.$disconnect();
          await closeRedis();
        } catch (error) {
          logger.error({ err: error }, 'Error while closing connections');
        }

        clearTimeout(forceExit);

        if (closeError) {
          logger.error({ err: closeError }, 'HTTP server closed with an error');
          process.exit(1);
        }

        logger.info('LANDSADDA API stopped cleanly');
        process.exit(0);
      })();
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'Unhandled promise rejection');
  });

  process.on('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'Uncaught exception. Shutting down.');
    shutdown('SIGTERM');
  });
}

try {
  start();
} catch (error) {
  logger.fatal({ err: error }, 'Failed to start LANDSADDA API');
  process.exit(1);
}
