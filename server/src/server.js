const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDatabase, disconnectDatabase, isDatabaseConnected } = require('./config/database');
const { createApp } = require('./app');
const { startJobs } = require('./jobs');

async function main() {
  await connectDatabase();
  const dbConnected = isDatabaseConnected();
  const sessionStore = dbConnected
    ? MongoStore.create({ client: mongoose.connection.getClient(), collectionName: 'sessions', ttl: 7 * 24 * 3600 })
    : undefined;
  const app = createApp({ sessionStore });
  const port = env.PORT || 3000;
  const server = app.listen(port, '0.0.0.0', () =>
    logger.info('Contestline API listening', { port, host: '0.0.0.0', env: env.NODE_ENV, dbConnected })
  );
  server.on('error', (err) => {
    logger.error('HTTP server failed to start', { port, code: err.code, message: err.message });
    process.exit(1);
  });
  const stopJobs = dbConnected
    ? startJobs()
    : (() => { logger.info('Background jobs skipped: running in in-memory mode'); return () => {}; })();

  if (env.isProd) {
    if (env.usingEphemeralSessionSecret) {
      logger.warn('SESSION_SECRET is not set — using an ephemeral key (sessions will reset on restart)');
    }
    if (env.usingEphemeralEncryptionKey) {
      logger.warn('TOKEN_ENCRYPTION_KEY is not set — using an ephemeral key (encrypted tokens will not persist across restarts)');
    }
    if (!env.MONGODB_URI) {
      logger.warn('MONGODB_URI is not set — running with in-memory storage (data will reset on restart)');
    }
  }
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    logger.info('Using Firebase Google Auth flow (server-side OAuth redirect secrets not configured)');
  }
  if (!env.CLIST_USERNAME || !env.CLIST_API_KEY) {
    logger.info('CLIST credentials not configured: using live public contest feeds');
  }

  let closing = false;
  const shutdown = async (signal) => {
    if (closing) return;
    closing = true;
    logger.info('Shutting down', { signal });
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    stopJobs();
    server.close(async () => {
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => logger.error('Unhandled rejection', { err }));
}

main().catch((err) => {
  logger.error('Fatal startup error', { err });
  process.exit(1);
});
