import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { disconnectDatabase, prisma } from './config/database';
import { startBackgroundJobs, stopBackgroundJobs } from './jobs/job-runner';

async function bootstrap() {
  await prisma.$connect();
  logger.info('Connected to PostgreSQL database');

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`CLMS API listening on http://localhost:${env.PORT}${env.API_PREFIX}`);
    logger.info(`Swagger UI available at http://localhost:${env.PORT}/api/docs`);
  });

  startBackgroundJobs();

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    stopBackgroundJobs();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', { err });
  process.exit(1);
});
