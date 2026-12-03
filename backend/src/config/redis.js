'use strict';

/**
 * redis.js — Redis client singleton (official redis package)
 */

const { createClient } = require('redis');

const REDIS_ENABLED = process.env.REDIS_ENABLED !== 'false';
const REDIS_REQUIRED = REDIS_ENABLED && process.env.REDIS_REQUIRED === 'true';

class OfficialRedisCompatWrapper {
  constructor(nativeClient) {
    this.native = nativeClient;
  }

  on(event, handler) {
    this.native.on(event, handler);
    return this;
  }

  async get(key) {
    if (!this.native || !this.native.isOpen) return null;
    return await this.native.get(key);
  }

  async set(key, value, ...args) {
    if (!this.native || !this.native.isOpen) return null;
    if (args[0] === 'EX') {
      const ttl = args[1];
      return await this.native.set(key, value, { EX: ttl });
    }
    return await this.native.set(key, value);
  }

  async del(key) {
    if (!this.native || !this.native.isOpen) return null;
    return await this.native.del(key);
  }

  async info(section) {
    return await this.native.info(section);
  }

  async dbsize() {
    return await this.native.dbSize();
  }

  pipeline() {
    const multi = this.native.multi();
    const pipeline = {
      sadd: (key, member) => {
        multi.sAdd(key, member);
        return pipeline;
      },
      expire: (key, ttl) => {
        multi.expire(key, ttl);
        return pipeline;
      },
      exec: async () => {
        const results = await multi.exec();
        return results.map((val) => [null, val]);
      },
    };
    return pipeline;
  }

  async quit() {
    await this.native.quit();
  }
}

let client = null;
let compatClient = null;

if (REDIS_ENABLED && process.env.NODE_ENV !== 'test') {
  const url = process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || '127.0.0.1'}:${process.env.REDIS_PORT || 6379}`;

  client = createClient({
    url,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 5) {
          console.warn('[Redis] Max reconnection attempts reached. Disabling connection retries.');
          return false;
        }
        return Math.min(retries * 500, 2000);
      },
    },
  });

  client.on('error', (err) => console.warn('[Redis] Error:', err.message));
  client.on('connect', () => console.log('[Redis] Connecting...'));
  client.on('ready', () => console.log('[Redis] Redis Connected'));
  client.on('end', () => console.warn('[Redis] Connection closed'));

  compatClient = new OfficialRedisCompatWrapper(client);
}

function getClient() {
  return compatClient;
}

async function connect() {
  if (!client) return false;
  if (client.isReady) return true;

  try {
    await client.connect();
    return client.isReady;
  } catch (err) {
    console.error('[Redis] Failed to connect on startup:', err.message);
    return false;
  }
}

function isReady() {
  return Boolean(client && client.isReady);
}

function isRedisEnabled() {
  return REDIS_ENABLED;
}

function isRedisRequired() {
  return REDIS_REQUIRED;
}

async function disconnect() {
  if (client) {
    await client.quit().catch(() => {});
    client = null;
    compatClient = null;
  }
}

module.exports = {
  getClient,
  connect,
  disconnect,
  isReady,
  isRedisEnabled,
  isRedisRequired,
};
