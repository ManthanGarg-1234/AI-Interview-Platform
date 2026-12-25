/**
 * server.js — HTTP server entry point (no Express logic here)
 */

import type { Server } from 'node:http';

require('dotenv').config({ override: true });

const app = require('./app');
const logger = require('./config/logger');
const { connectDB, disconnectDB } = require('./config/db');
const { connect: connectRedis, disconnect: disconnectRedis, isRedisEnabled } = require('./config/redis');
const initSocket = require('./socket');
const { validateJwtConfiguration } = require('./utils/jwt.utils');
const { validateEncryptionConfig } = require('./utils/crypto.utils');
const { registerAllJobHandlers } = require('./services/jobHandlers');
const { validateEnvironment } = require('./config/env');
const { startJobWorker, stopJobWorker } = require('./services/jobQueue.service');
const { startAccountDeletionPurgeWorker, stopAccountDeletionPurgeWorker } = require('./services/accountDeletion.service');
const { enqueueJob } = require('./services/jobQueue.service');

const PORT = process.env.PORT || 5000;

let server: Server | null = null;
let reminderTimer: ReturnType<typeof setInterval> | null = null;

async function startServer() {
  validateEnvironment();
  validateJwtConfiguration();
  validateEncryptionConfig();
  const dbConnected = await connectDB();
  if (!dbConnected) {
    logger.error('MongoDB failed to connect on startup. Server readiness endpoint will report 503 until connected.');
  } else {
    registerAllJobHandlers();
    startJobWorker();
    startAccountDeletionPurgeWorker();
    const enqueueReminderSync = () => {
      enqueueJob({
        type: 'application_reminder_sync',
        payload: {},
        idempotencyKey: `application-reminder-sync:${new Date().toISOString().slice(0, 16)}`,
        maxAttempts: 3,
      }).catch(() => {});
    };
    enqueueReminderSync();
    reminderTimer = setInterval(enqueueReminderSync, 5 * 60 * 1000);
  }

  if (isRedisEnabled()) {
    await connectRedis();
  }

  const httpServer = app.listen(PORT, () => {
    logger.info(`Server running in [${process.env.NODE_ENV || 'development'}] mode on port ${PORT}`);
  });
  httpServer.requestTimeout = 30 * 1000;
  httpServer.headersTimeout = 35 * 1000;
  server = httpServer;

  initSocket(server);
  return server;
}

const shutdown = (signal: string, exitCode = 0) => {
  logger.info(`${signal} received. Shutting down gracefully...`);
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
  }
  stopJobWorker();
  stopAccountDeletionPurgeWorker();
  const finish = async () => {
    await disconnectRedis().catch(() => {});
    await disconnectDB().catch(() => {});
    logger.info('Process terminated.');
    process.exit(exitCode);
  };

  if (server) {
    server.close(finish);
  } else {
    finish();
  }
};

process.on('unhandledRejection', (reason: unknown) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  logger.error(`Unhandled Rejection: ${err.name || 'Error'} — ${err.message || 'Unknown'}`);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (err: Error) => {
  logger.error(`Uncaught Exception: ${err.name || 'Error'} — ${err.message || 'Unknown'}`);
  process.exit(1);
});

process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
