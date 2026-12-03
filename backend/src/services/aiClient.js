const groq = require('../config/groq');
const logger = require('../config/logger');

const DEFAULT_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 25000;
const RETRYABLE_STATUSES = new Set([408, 409, 429, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set(['ETIMEDOUT', 'ECONNRESET', 'ECONNABORTED', 'EAI_AGAIN', 'AI_TIMEOUT']);

const getHeader = (headers, name) => {
  if (typeof headers?.get === 'function') return headers.get(name);
  return headers?.[name] || headers?.[name.toLowerCase()];
};

const getRetryDelayMs = (error, attempt) => {
  const headers = error?.headers || error?.response?.headers;
  const retryAfter = getHeader(headers, 'retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) {
      return Math.min(120_000, Math.max(1000, seconds * 1000));
    }
    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(dateDelay) && dateDelay > 0) {
      return Math.min(120_000, dateDelay);
    }
  }

  const tokenReset = getHeader(headers, 'x-ratelimit-reset-tokens');
  const resetParts = String(tokenReset || '').matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h)/g);
  let resetDelay = 0;
  for (const [, value, unit] of resetParts) {
    const multiplier = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[unit];
    resetDelay += Number(value) * multiplier;
  }
  if (resetDelay > 0) return Math.min(120_000, resetDelay);

  const isRateLimited = (error?.status || error?.response?.status) === 429;
  const baseDelay = isRateLimited ? 60_000 : 400;
  return Math.min(120_000, baseDelay * (2 ** attempt));
};

const metrics = {
  requests: 0,
  successes: 0,
  failures: 0,
  retries: 0,
  totalLatencyMs: 0,
  totalPromptTokens: 0,
  totalCompletionTokens: 0,
  totalTokens: 0,
  lastErrorAt: null,
  lastErrorCode: null,
  byOperation: {},
};

const isGroqConfigured = () => {
  if (typeof groq?.isConfigured === 'function') {
    return groq.isConfigured();
  }
  return Boolean(process.env.GROQ_API_KEY || groq?.chat?.completions?.create);
};

const withTimeout = (promise, timeoutMs) => {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`AI provider request timed out after ${timeoutMs}ms.`);
      err.status = 504;
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const recordOperationMetric = (operation, { ok, latencyMs, usage, errorCode }) => {
  const op = metrics.byOperation[operation] ||= {
    requests: 0,
    successes: 0,
    failures: 0,
    totalLatencyMs: 0,
  };
  op.requests += 1;
  op.totalLatencyMs += latencyMs;
  if (ok) {
    op.successes += 1;
  } else {
    op.failures += 1;
    metrics.lastErrorAt = new Date().toISOString();
    metrics.lastErrorCode = errorCode || 'UNKNOWN';
  }

  if (usage && typeof usage === 'object') {
    metrics.totalPromptTokens += Number(usage.prompt_tokens) || 0;
    metrics.totalCompletionTokens += Number(usage.completion_tokens) || 0;
    metrics.totalTokens += Number(usage.total_tokens) || 0;
  }
};

/**
 * Execute a Groq chat completion with bounded retries, timeout, and structured metrics.
 */
const runChatCompletion = async (
  params,
  { operation = 'chat_completion', attempts = 3, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) => {
  if (params?.stream) {
    throw new Error('Use groq.chat.completions.create directly for streaming responses.');
  }

  const startedAt = Date.now();
  metrics.requests += 1;

  for (let attempt = 0; ; attempt += 1) {
    try {
      const payload = {
        model: DEFAULT_MODEL,
        ...params,
      };
      const response = await withTimeout(groq.chat.completions.create(payload), timeoutMs);
      const latencyMs = Date.now() - startedAt;
      metrics.successes += 1;
      metrics.totalLatencyMs += latencyMs;
      recordOperationMetric(operation, { ok: true, latencyMs, usage: response?.usage });
      return response;
    } catch (error) {
      const status = error?.status || error?.response?.status;
      const code = error?.code || error?.name || 'AI_ERROR';
      const retryable = (RETRYABLE_STATUSES.has(status) || RETRYABLE_CODES.has(code)) && code !== 'AI_NOT_CONFIGURED';

      if (attempt + 1 >= attempts || !retryable) {
        const latencyMs = Date.now() - startedAt;
        metrics.failures += 1;
        metrics.totalLatencyMs += latencyMs;
        recordOperationMetric(operation, { ok: false, latencyMs, errorCode: String(code) });
        logger.warn(`[AI] operation=${operation} failed status=${status || 'none'} code=${code} latencyMs=${latencyMs}`);
        throw error;
      }

      metrics.retries += 1;
      const jitter = Math.floor(Math.random() * 150);
      const delayMs = Math.min(120_000, getRetryDelayMs(error, attempt) + jitter);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
};

const getAiMetrics = () => ({
  configured: isGroqConfigured(),
  model: DEFAULT_MODEL,
  requests: metrics.requests,
  successes: metrics.successes,
  failures: metrics.failures,
  failureRate: metrics.requests ? Number((metrics.failures / metrics.requests).toFixed(4)) : 0,
  retries: metrics.retries,
  avgLatencyMs: metrics.requests ? Math.round(metrics.totalLatencyMs / metrics.requests) : 0,
  tokens: {
    prompt: metrics.totalPromptTokens,
    completion: metrics.totalCompletionTokens,
    total: metrics.totalTokens,
  },
  lastErrorAt: metrics.lastErrorAt,
  lastErrorCode: metrics.lastErrorCode,
  byOperation: Object.fromEntries(
    Object.entries(metrics.byOperation).map(([name, entry]) => [
      name,
      {
        requests: entry.requests,
        successes: entry.successes,
        failures: entry.failures,
        avgLatencyMs: entry.requests ? Math.round(entry.totalLatencyMs / entry.requests) : 0,
      },
    ]),
  ),
});

const resetAiMetrics = () => {
  metrics.requests = 0;
  metrics.successes = 0;
  metrics.failures = 0;
  metrics.retries = 0;
  metrics.totalLatencyMs = 0;
  metrics.totalPromptTokens = 0;
  metrics.totalCompletionTokens = 0;
  metrics.totalTokens = 0;
  metrics.lastErrorAt = null;
  metrics.lastErrorCode = null;
  metrics.byOperation = {};
};

module.exports = {
  DEFAULT_MODEL,
  isGroqConfigured,
  runChatCompletion,
  getAiMetrics,
  resetAiMetrics,
};
