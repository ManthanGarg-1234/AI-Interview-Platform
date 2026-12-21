type RequestMetrics = {
  requests: number;
  errors: number;
  totalDurationMs: number;
  maxDurationMs: number;
  statusCodes: Record<number, number>;
};

const requestMetrics: RequestMetrics = {
  requests: 0,
  errors: 0,
  totalDurationMs: 0,
  maxDurationMs: 0,
  statusCodes: {},
};

const recordRequest = ({ statusCode, durationMs }: { statusCode: number; durationMs: number }): void => {
  requestMetrics.requests += 1;
  requestMetrics.totalDurationMs += durationMs;
  requestMetrics.maxDurationMs = Math.max(requestMetrics.maxDurationMs, durationMs);
  if (statusCode >= 400) requestMetrics.errors += 1;
  requestMetrics.statusCodes[statusCode] = (requestMetrics.statusCodes[statusCode] || 0) + 1;
};

const getRequestMetrics = () => ({
  requests: requestMetrics.requests,
  errors: requestMetrics.errors,
  averageDurationMs: requestMetrics.requests
    ? Math.round(requestMetrics.totalDurationMs / requestMetrics.requests)
    : 0,
  maxDurationMs: requestMetrics.maxDurationMs,
  statusCodes: { ...requestMetrics.statusCodes },
});

module.exports = { recordRequest, getRequestMetrics };
