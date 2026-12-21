'use strict';

/**
 * redis.js — Redis client singleton (official redis package)
 */

import { createClient } from 'redis';

type NativeRedisClient = ReturnType<typeof createClient>;

const REDIS_ENABLED = process.env.REDIS_ENABLED !== 'false';
const REDIS_REQUIRED = REDIS_ENABLED && process.env.REDIS_REQUIRED === 'true';

class OfficialRedisCompatWrapper {
  readonly native: NativeRedisClient;

  constructor(nativeClient: NativeRedisClient) {
    this.native = nativeClient;
  }

  on(event: 'error', handler: (error: Error) => void): this;
  on(event: 'connect' | 'ready' | 'end', handler: () => void): this;
  on(
    event: 'error' | 'connect' | 'ready' | 'end',
    handler: ((error: Error) => void) | (() => void),
  ): this {
    this.native.on(event, handler);
    return this;
  }

  async get(key: string) {
    if (!this.native || !this.native.isOpen) return null;
    return await this.native.get(key);
  }

  async set(key: string, value: string, ...args: ['EX', number] | []) {
    if (!this.native || !this.native.isOpen) return null;
    if (args[0] === 'EX' && args.length === 2) {
      const ttl = args[1];
      return await this.native.set(key, value, { EX: ttl });
    }
    return await this.native.set(key, value);
  }

  async del(key: string) {
    if (!this.native || !this.native.isOpen) return null;
    return await this.native.del(key);
  }

  async info(section?: string) {
    return await this.native.info(section);
  }

  async dbsize() {
    return await this.native.dbSize();
  }

  pipeline() {
    const multi = this.native.multi();
    const pipeline = {
      sadd: (key: string, member: string) => {
        multi.sAdd(key, member);
        return pipeline;
      },
      expire: (key: string, ttl: number) => {
        multi.expire(key, ttl);
        return pipeline;
      },
      exec: async () => {
        const results = await multi.exec();
        return results.map((val): [null, unknown] => [null, val]);
      },
    };
    return pipeline;
  }

  async quit() {
    await this.native.quit();
  }
}

let client: NativeRedisClient | null = null;
let compatClient: OfficialRedisCompatWrapper | null = null;

if (REDIS_ENABLED && process.env.NODE_ENV !== 'test') {
  const url = process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || '127.0.0.1'}:${process.env.REDIS_PORT || 6379}`;

  client = createClient({
    url,
    socket: {
      reconnectStrategy: (retries: number) => {
        if (retries > 5) {
          console.warn('[Redis] Max reconnection attempts reached. Disabling connection retries.');
          return false;
        }
        return Math.min(retries * 500, 2000);
      },
    },
  });

  client.on('error', (err: Error) => console.warn('[Redis] Error:', err.message));
  client.on('connect', () => console.log('[Redis] Connecting...'));
  client.on('ready', () => console.log('[Redis] Redis Connected'));
  client.on('end', () => console.warn('[Redis] Connection closed'));

  compatClient = new OfficialRedisCompatWrapper(client);
}

function getClient() {
  return compatClient;
}

async function connect() {
  const activeClient = client;
  if (!activeClient) return false;
  if (activeClient.isReady) return true;

  try {
    await activeClient.connect();
    return activeClient.isReady;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Redis] Failed to connect on startup:', message);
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
  const activeClient = client;
  if (activeClient) {
    await activeClient.quit().catch(() => {});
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
