import mongoose from 'mongoose';
import type { ConnectOptions } from 'mongoose';

const logger = require('./logger');

let connectionPromise: Promise<boolean> | null = null;
let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected. Waiting for driver reconnect...');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected');
  });

  mongoose.connection.on('error', (err: Error) => {
    logger.error(`MongoDB runtime error: ${err.message}`);
  });
};

const isDBReady = () => mongoose.connection.readyState === 1;

const connectDB = async ({ retries = 2, retryDelayMs = 1500 } = {}) => {
  attachConnectionListeners();

  if (isDBReady()) {
    return true;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGO_URI;
  if (!uri || !String(uri).trim()) {
    logger.error('MongoDB connection skipped: MONGO_URI is not configured.');
    return false;
  }

  connectionPromise = (async () => {
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const conn = await mongoose.connect(uri, {
          bufferCommands: false,
          serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 5000,
        } satisfies ConnectOptions);
        logger.info(`MongoDB connected (${conn.connection.name || 'default'})`);
        return true;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger.error(`MongoDB connection attempt ${attempt + 1} failed: ${message}`);
        if (attempt < retries) {
          await new Promise<void>((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
        }
      }
    }
    return false;
  })().finally(() => {
    connectionPromise = null;
  });

  return connectionPromise;
};

const disconnectDB = async () => {
  connectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
module.exports.isDBReady = isDBReady;
