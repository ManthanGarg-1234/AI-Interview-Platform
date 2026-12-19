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

const { EventEmitter } = require('events');
const httpMocks = {
  run(app, method, url, { headers: extraHeaders = {} } = {}) {
    return new Promise((resolve) => {
      const req = new EventEmitter();
      req.method = method;
      req.url = url;
      req.originalUrl = url;
      req.path = url.split('?')[0];
      req.headers = { 'x-no-compression': '1', ...extraHeaders };
      req.socket = { remoteAddress: '127.0.0.1' };
      req.connection = req.socket;

      const headers = {};
      const chunks = [];
      const res = new EventEmitter();
      res.statusCode = 200;
      res.headersSent = false;
      res.setHeader = (name, value) => {
        headers[String(name).toLowerCase()] = value;
      };
      res.getHeader = (name) => headers[String(name).toLowerCase()];
      res.removeHeader = (name) => {
        delete headers[String(name).toLowerCase()];
      };
      res.getHeaders = () => ({ ...headers });
      res.writeHead = (code, hdrs = {}) => {
        res.statusCode = code;
        Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
      };
      res.write = (chunk) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        return true;
      };
      res.end = (chunk) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        res.headersSent = true;
        const raw = Buffer.concat(chunks).toString('utf8');
        let body = raw;
        try {
          body = JSON.parse(raw);
        } catch {
          // leave raw string
        }
        resolve({ status: res.statusCode, headers, body });
      };

      app.handle(req, res);
    });
  },
};

const app = require('./app');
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

    let proxyAwareApp;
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

    expect(proxyAwareApp.get('trust proxy')).toBe(1);

    const request = (forwardedFor) => httpMocks.run(proxyAwareApp, 'GET', '/api/nonexistent', {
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
    expect(readyRes.body.services.database).toBe('disconnected');
    expect(legacyRes.status).toBe(503);
    expect(legacyRes.body.success).toBe(false);
  });

  test('/api/health/ready returns 200 when MongoDB is connected and Redis is optional', async () => {
    isDBReady.mockReturnValue(true);
    const res = await httpMocks.run(app, 'GET', '/api/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.services.database).toBe('connected');
  });

  test('/api/health/ready returns 503 when Redis is required and disconnected', async () => {
    isDBReady.mockReturnValue(true);
    isRedisEnabled.mockReturnValue(true);
    isRedisRequired.mockReturnValue(true);
    isRedisReady.mockReturnValue(false);

    const res = await httpMocks.run(app, 'GET', '/api/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.services.redis).toBe('disconnected');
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
