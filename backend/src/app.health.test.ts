import { EventEmitter } from 'node:events';
import type { Express, Request, Response } from 'express';

jest.mock('./config/db', () => ({
  isDBReady: jest.fn(() => false),
  connectDB: jest.fn(),
  disconnectDB: jest.fn(),
}));
jest.mock('./config/redis', () => ({
  isReady: jest.fn(() => false),
  isRedisEnabled: jest.fn(() => false),
  isRedisRequired: jest.fn(() => false),
  connect: jest.fn(),
  disconnect: jest.fn(),
  getClient: jest.fn(),
}));

interface HealthResponseBody {
  status?: string;
  success?: boolean;
  services?: {
    database?: string;
    redis?: string;
  };
  message?: string;
}

interface MockRequest extends EventEmitter {
  method: string;
  url: string;
  originalUrl: string;
  path: string;
  headers: Record<string, string>;
  socket: { remoteAddress: string };
  connection: { remoteAddress: string };
}

interface MockResponse extends EventEmitter {
  statusCode: number;
  headersSent: boolean;
  setHeader(name: string, value: string | number): void;
  getHeader(name: string): string | number | undefined;
  removeHeader(name: string): void;
  getHeaders(): Record<string, string | number | undefined>;
  writeHead(code: number, headers?: Record<string, string | number>): void;
  write(chunk: unknown): boolean;
  end(chunk?: unknown): void;
}

interface MockResult {
  status: number;
  headers: Record<string, string | number | undefined>;
  body: HealthResponseBody;
}

const httpMocks = {
  run(
    app: Express,
    method: string,
    url: string,
    { headers: extraHeaders = {} }: { headers?: Record<string, string> } = {},
  ): Promise<MockResult> {
    return new Promise<MockResult>((resolve) => {
      const req = Object.assign(new EventEmitter(), {
        method,
        url,
        originalUrl: url,
        path: url.split('?')[0],
        headers: { 'x-no-compression': '1', ...extraHeaders },
        socket: { remoteAddress: '127.0.0.1' },
        connection: { remoteAddress: '127.0.0.1' },
      }) as MockRequest;

      const headers: MockResult['headers'] = {};
      const chunks: Buffer[] = [];
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        headersSent: false,
        setHeader(name: string, value: string | number) {
          headers[name.toLowerCase()] = value;
        },
        getHeader(name: string) {
          return headers[name.toLowerCase()];
        },
        removeHeader(name: string) {
          delete headers[name.toLowerCase()];
        },
        getHeaders() {
          return { ...headers };
        },
        writeHead(code: number, responseHeaders: Record<string, string | number> = {}) {
          res.statusCode = code;
          Object.entries(responseHeaders).forEach(([key, value]) => res.setHeader(key, value));
        },
        write(chunk: unknown) {
          if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          return true;
        },
        end(chunk?: unknown) {
          if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          res.headersSent = true;
          const raw = Buffer.concat(chunks).toString('utf8');
          let body: HealthResponseBody;
          try {
            const parsed: unknown = JSON.parse(raw);
            body = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
              ? parsed as HealthResponseBody
              : {};
          } catch {
            body = { message: raw };
          }
          resolve({ status: res.statusCode, headers, body });
        },
      }) as MockResponse;

      (app as Express & { handle(req: Request, res: Response): void }).handle(
        req as unknown as Request,
        res as unknown as Response,
      );
    });
  },
};

const app: Express = require('./app');
const { isDBReady } = require('./config/db');
const { isReady: isRedisReady, isRedisEnabled, isRedisRequired } = require('./config/redis');

describe('Health, liveness, and readiness endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isDBReady.mockReturnValue(false);
    isRedisEnabled.mockReturnValue(false);
    isRedisRequired.mockReturnValue(false);
    isRedisReady.mockReturnValue(false);
  });

  test('uses the forwarded client IP for rate limiting when one proxy hop is trusted', async () => {
    const previousTrustProxyHops = process.env.TRUST_PROXY_HOPS;
    const previousRateLimitMax = process.env.RATE_LIMIT_MAX;
    process.env.TRUST_PROXY_HOPS = '1';
    process.env.RATE_LIMIT_MAX = '1';

    let proxyAwareApp: Express | undefined;
    try {
      jest.isolateModules(() => {
        proxyAwareApp = require('./app');
      });
    } finally {
      if (previousTrustProxyHops === undefined) delete process.env.TRUST_PROXY_HOPS;
      else process.env.TRUST_PROXY_HOPS = previousTrustProxyHops;
      if (previousRateLimitMax === undefined) delete process.env.RATE_LIMIT_MAX;
      else process.env.RATE_LIMIT_MAX = previousRateLimitMax;
    }

    const isolatedApp = proxyAwareApp;
    if (!isolatedApp) throw new Error('The isolated Express app was not initialized.');
    expect(isolatedApp.get('trust proxy')).toBe(1);

    const request = (forwardedFor: string) => httpMocks.run(isolatedApp, 'GET', '/api/nonexistent', {
      headers: { 'x-forwarded-for': forwardedFor },
    });

    expect((await request('198.51.100.10')).status).toBe(404);
    expect((await request('198.51.100.10')).status).toBe(429);
    expect((await request('198.51.100.11')).status).toBe(404);
  });

  test('/api/health/live returns 200 even when dependencies are down and attaches X-Request-Id', async () => {
    const res = await httpMocks.run(app, 'GET', '/api/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('alive');
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  test('/api/health/ready and /api/health return 503 when MongoDB is disconnected', async () => {
    isDBReady.mockReturnValue(false);
    const readyRes = await httpMocks.run(app, 'GET', '/api/health/ready');
    const legacyRes = await httpMocks.run(app, 'GET', '/api/health');

    expect(readyRes.status).toBe(503);
    expect(readyRes.body.services?.database).toBe('disconnected');
    expect(legacyRes.status).toBe(503);
    expect(legacyRes.body.success).toBe(false);
  });

  test('/api/health/ready returns 200 when MongoDB is connected and Redis is optional', async () => {
    isDBReady.mockReturnValue(true);
    const res = await httpMocks.run(app, 'GET', '/api/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.services?.database).toBe('connected');
  });

  test('/api/health/ready returns 503 when Redis is required and disconnected', async () => {
    isDBReady.mockReturnValue(true);
    isRedisEnabled.mockReturnValue(true);
    isRedisRequired.mockReturnValue(true);
    isRedisReady.mockReturnValue(false);

    const res = await httpMocks.run(app, 'GET', '/api/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.services?.redis).toBe('disconnected');
  });

  test('/api/auth/refresh accepts the HttpOnly refresh cookie without a request-body token', async () => {
    const previousRefreshSecret = process.env.JWT_REFRESH_SECRET;
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-cookie-validation';
    try {
      const res = await httpMocks.run(app, 'POST', '/api/auth/refresh', {
        headers: { cookie: 'candidate_refresh_token=invalid-refresh-token' },
      });
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/expired|invalid/i);
    } finally {
      if (previousRefreshSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
      else process.env.JWT_REFRESH_SECRET = previousRefreshSecret;
    }
  });
});
