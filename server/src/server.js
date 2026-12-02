const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const cacheService = require('./services/cacheService');

const startServer = async () => {
  await connectDB();
  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(
      `[${env.appName}] Server running on port ${env.port} (${env.nodeEnv}) | Storage: ${env.storageDriver} | Cache: ${cacheService.getInfo().driver}`
    );
  });

  const shutdown = async (signal) => {
    console.log(`\n[Server] ${signal} received. Closing gracefully...`);
    server.close(async () => {
      await cacheService.close().catch(() => {});
      await disconnectDB().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
