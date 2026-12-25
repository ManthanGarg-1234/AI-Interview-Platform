const groq = require('../config/groq');
const logger = require('../config/logger');
import type {
  ChatCompletion,
  ChatCompletionCreateParamsNonStreaming,
} from 'groq-sdk/resources/chat/completions';

const DEFAULT_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 25000;
const RETRYABLE_STATUSES = new Set([408, 409, 429, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set(['ETIMEDOUT', 'ECONNRESET', 'ECONNABORTED', 'EAI_AGAIN', 'AI_TIMEOUT']);

type ProviderError = {
  status?: number;
  code?: string;
  name?: string;
  headers?: unknown;
  response?: { status?: number; headers?: unknown };
};

type OperationMetrics = {
  requests: number;
  successes: number;
  failures: number;
  totalLatencyMs: number;
};

type AiMetrics = {
  requests: number;
  successes: number;
  failures: number;
  retries: number;
  totalLatencyMs: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  lastErrorAt: string | null;
  lastErrorCode: string | null;
  byOperation: Record<string, OperationMetrics>;
};

type OperationResult = {
  ok: boolean;
  latencyMs: number;
  usage?: ChatCompletion.Usage;
  errorCode?: string;
  retries?: number;
};

const asProviderError = (error: unknown): ProviderError =>
  typeof error === 'object' && error !== null ? error as ProviderError : {};

const getHeader = (headers: unknown, name: string): string | null => {
  if (typeof headers !== 'object' || headers === null) return null;
  const headerSource = headers as { get?: (key: string) => string | null } & Record<string, unknown>;
  if (typeof headerSource.get === 'function') return headerSource.get(name);
  const value = headerSource[name] || headerSource[name.toLowerCase()];
  return typeof value === 'string' ? value : null;
};

const getRetryDelayMs = (error: unknown, attempt: number): number => {
  const providerError = asProviderError(error);
  const headers = providerError.headers || providerError.response?.headers;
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
    const multiplier = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[unit as 'ms' | 's' | 'm' | 'h'];
    if (multiplier !== undefined) resetDelay += Number(value) * multiplier;
  }
  if (resetDelay > 0) return Math.min(120_000, resetDelay);

  const isRateLimited = (providerError.status || providerError.response?.status) === 429;
  const baseDelay = isRateLimited ? 60_000 : 400;
  return Math.min(120_000, baseDelay * (2 ** attempt));
};

const metrics: AiMetrics = {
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

const withTimeout = <T>(promise: Promise<T>, timeoutMs: number): Promise<T> => {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = Object.assign(
        new Error(`AI provider request timed out after ${timeoutMs}ms.`),
        { status: 504, code: 'AI_TIMEOUT' },
      );
      reject(err);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const recordOperationMetric = (operation: string, { ok, latencyMs, usage, errorCode, retries = 0 }: OperationResult): void => {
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

  try {
    const { isDBReady } = require('./../config/db');
    if (isDBReady()) {
      const AiUsage = require('../models/AiUsage.model');
      const inputTokens = usage && typeof usage === 'object' ? Number(usage.prompt_tokens) || 0 : 0;
      const outputTokens = usage && typeof usage === 'object' ? Number(usage.completion_tokens) || 0 : 0;
      const inputCostPerMillion = Number(process.env.AI_INPUT_COST_PER_MILLION_USD) || 0;
      const outputCostPerMillion = Number(process.env.AI_OUTPUT_COST_PER_MILLION_USD) || 0;
      const estimatedCost = (
        (inputTokens / 1_000_000) * inputCostPerMillion
        + (outputTokens / 1_000_000) * outputCostPerMillion
      );
      const date = new Date().toISOString().slice(0, 10);
      AiUsage.findOneAndUpdate(
        { date, provider: 'groq', model: DEFAULT_MODEL, feature: operation },
        {
          $setOnInsert: { date, provider: 'groq', model: DEFAULT_MODEL, feature: operation },
          $inc: {
            requests: 1,
            successes: ok ? 1 : 0,
            failures: ok ? 0 : 1,
            retries,
            inputTokens,
            outputTokens,
            estimatedCostUsd: estimatedCost,
            latencyMs,
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      ).catch(() => {});
    }
  } catch {
    // Telemetry must never break AI operations.
  }
};

/**
 * Execute a Groq chat completion with bounded retries, timeout, and structured metrics.
 */
const runChatCompletion = async (
  params: ChatCompletionCreateParamsNonStreaming,
  { operation = 'chat_completion', attempts = 3, timeoutMs = DEFAULT_TIMEOUT_MS }: {
    operation?: string;
    attempts?: number;
    timeoutMs?: number;
  } = {},
): Promise<ChatCompletion> => {
  if (params?.stream) {
    throw new Error('Use groq.chat.completions.create directly for streaming responses.');
  }

  const startedAt = Date.now();
  metrics.requests += 1;

  for (let attempt = 0; ; attempt += 1) {
    try {
      const payload = Object.assign({ model: DEFAULT_MODEL }, params);
      const response = await withTimeout<ChatCompletion>(groq.chat.completions.create(payload), timeoutMs);
      const latencyMs = Date.now() - startedAt;
      metrics.successes += 1;
      metrics.totalLatencyMs += latencyMs;
      recordOperationMetric(operation, { ok: true, latencyMs, usage: response?.usage, retries: attempt });
      return response;
    } catch (error) {
      const providerError = asProviderError(error);
      const status = providerError.status || providerError.response?.status;
      const code = providerError.code || providerError.name || 'AI_ERROR';
      const retryable = ((status !== undefined && RETRYABLE_STATUSES.has(status)) || RETRYABLE_CODES.has(code)) && code !== 'AI_NOT_CONFIGURED';

      if (attempt + 1 >= attempts || !retryable) {
        const latencyMs = Date.now() - startedAt;
        metrics.failures += 1;
        metrics.totalLatencyMs += latencyMs;
        recordOperationMetric(operation, { ok: false, latencyMs, errorCode: String(code), retries: attempt });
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
