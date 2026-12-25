const os = require('os');
const crypto = require('crypto');
const BackgroundJob = require('../models/BackgroundJob.model');
const logger = require('../config/logger');

const WORKER_ID = `${os.hostname()}-${process.pid}-${crypto.randomUUID().slice(0, 6)}`;
const DEFAULT_LEASE_MS = Number(process.env.JOB_LEASE_MS) || 120_000;
const DEFAULT_POLL_INTERVAL_MS = Number(process.env.JOB_POLL_INTERVAL_MS) || 5000;

type JobId = string | import('mongoose').Types.ObjectId;
type JobPayload = Record<string, unknown>;
type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'dead_letter';

type BackgroundJobRecord = {
  _id: JobId;
  type: string;
  status: JobStatus;
  payload: JobPayload;
  attempts: number;
  maxAttempts: number;
  timeoutMs: number;
};

type JobHandler = (payload: JobPayload, job: BackgroundJobRecord) => unknown | Promise<unknown>;
type EnqueueJobOptions = {
  type?: string;
  payload?: JobPayload;
  idempotencyKey?: string | null;
  maxAttempts?: number;
  timeoutMs?: number;
};

const handlers = new Map<string, JobHandler>();
let pollTimer: ReturnType<typeof setInterval> | null = null;
let isShuttingDown = false;
const activeRetryTimers = new Set<ReturnType<typeof setTimeout>>();

const getErrorMessage = (error: unknown, fallback: string): string =>
  String(error && typeof error === 'object' && 'message' in error && error.message
    ? error.message
    : fallback);

const registerJobHandler = (type: string, fn: JobHandler): void => {
  handlers.set(type, fn);
};

const clearJobHandlers = () => {
  handlers.clear();
};

const withTimeout = <T>(promise: T | PromiseLike<T>, timeoutMs: number): Promise<T> => {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return Promise.resolve(promise);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Background job timed out after ${timeoutMs}ms.`) as Error & { code: string };
      err.code = 'JOB_TIMEOUT';
      reject(err);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
  });

  return Promise.race([Promise.resolve(promise), timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const computeBackoffMs = (attempts: number): number => Math.min(60_000, 1000 * (2 ** Math.max(1, attempts)));

/**
 * Atomically claim the next eligible job (or a specific jobId) using findOneAndUpdate.
 * Guarantees only one worker can hold the lease for a job at a time.
 */
const claimJob = async (jobId: JobId | null = null) => {
  const now = new Date();
  const leaseExpiresAt = new Date(now.getTime() + DEFAULT_LEASE_MS);

  const eligibilityFilter = {
    $or: [
      { status: 'queued', $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }] },
      { status: 'failed', nextRetryAt: { $lte: now } },
      { status: 'running', leaseExpiresAt: { $lte: now } },
    ],
  };

  const query = jobId
    ? { _id: jobId, ...eligibilityFilter }
    : eligibilityFilter;

  return BackgroundJob.findOneAndUpdate(
    query,
    {
      $set: {
        status: 'running',
        lockedBy: WORKER_ID,
        leaseExpiresAt,
        startedAt: now,
      },
      $inc: { attempts: 1 },
    },
    {
      returnDocument: 'after',
      sort: { createdAt: 1 },
    },
  );
};

/**
 * Execute a claimed job, handling completion, exponential backoff retries, and dead-lettering.
 */
const executeClaimedJob = async (job: BackgroundJobRecord | null) => {
  if (!job) return null;

  const handler = handlers.get(job.type);
  if (!handler) {
    return BackgroundJob.findByIdAndUpdate(
      job._id,
      {
        $set: {
          status: 'dead_letter',
          lastError: `No handler registered for job type "${job.type}".`,
          lockedBy: null,
          leaseExpiresAt: null,
        },
      },
      { returnDocument: 'after' },
    );
  }

  try {
    await withTimeout(Promise.resolve(handler(job.payload, job)), job.timeoutMs || DEFAULT_LEASE_MS);
    return await BackgroundJob.findByIdAndUpdate(
      job._id,
      {
        $set: {
          status: 'completed',
          completedAt: new Date(),
          lastError: '',
          lockedBy: null,
          leaseExpiresAt: null,
        },
      },
      { returnDocument: 'after' },
    );
  } catch (error: unknown) {
    const message = getErrorMessage(error, 'Job execution failed').slice(0, 2000);
    const exhausted = job.attempts >= (job.maxAttempts || 3);

    if (exhausted) {
      return BackgroundJob.findByIdAndUpdate(
        job._id,
        {
          $set: {
            status: 'dead_letter',
            lastError: message,
            lockedBy: null,
            leaseExpiresAt: null,
          },
        },
        { returnDocument: 'after' },
      );
    }

    const backoffMs = computeBackoffMs(job.attempts);
    const nextRetryAt = new Date(Date.now() + backoffMs);
    const updated = await BackgroundJob.findByIdAndUpdate(
      job._id,
      {
        $set: {
          status: 'failed',
          lastError: message,
          nextRetryAt,
          lockedBy: null,
          leaseExpiresAt: null,
        },
      },
      { returnDocument: 'after' },
    );

    if (!isShuttingDown) {
      const timer = setTimeout(() => {
        activeRetryTimers.delete(timer);
        if (!isShuttingDown) {
          runJob(job._id).catch(() => {});
        }
      }, backoffMs);
      if (typeof timer.unref === 'function') timer.unref();
      activeRetryTimers.add(timer);
    }

    return updated;
  }
};

const runJob = async (jobId: JobId) => {
  if (isShuttingDown) return null;
  const claimed = await claimJob(jobId);
  if (!claimed) return null;
  return executeClaimedJob(claimed);
};

/**
 * Enqueue a persistent background job with idempotency-key deduplication.
 */
const enqueueJob = async ({
  type,
  payload = {},
  idempotencyKey = null,
  maxAttempts = 3,
  timeoutMs = DEFAULT_LEASE_MS,
}: EnqueueJobOptions = {}) => {
  if (idempotencyKey) {
    const existing = await BackgroundJob.findOne({ idempotencyKey });
    if (existing && ['queued', 'running', 'completed', 'failed'].includes(existing.status)) {
      return { job: existing, deduplicated: true };
    }
  }

  let job;
  try {
    job = await BackgroundJob.create({
      type,
      payload,
      idempotencyKey: idempotencyKey || undefined,
      maxAttempts,
      timeoutMs,
      status: 'queued',
    });
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 11000 && idempotencyKey) {
      const existing = await BackgroundJob.findOne({ idempotencyKey });
      if (existing) return { job: existing, deduplicated: true };
    }
    throw err;
  }

  if (!isShuttingDown) {
    setImmediate(() => {
      runJob(job._id).catch((err) => {
        logger.warn(`[JobQueue] Unhandled error running job ${job._id}: ${getErrorMessage(err, String(err))}`);
      });
    });
  }

  return { job, deduplicated: false };
};

/**
 * Recover interrupted jobs (expired leases) and process pending/due jobs after restart.
 */
const recoverAndDrainJobs = async ({ limit = 10 }: { limit?: number } = {}) => {
  if (isShuttingDown) return 0;
  const now = new Date();

  // Move any expired-lease jobs that already exhausted maxAttempts to dead_letter
  await BackgroundJob.updateMany(
    {
      status: 'running',
      leaseExpiresAt: { $lte: now },
      $expr: { $gte: ['$attempts', '$maxAttempts'] },
    },
    {
      $set: {
        status: 'dead_letter',
        lastError: 'Worker lease expired after reaching maximum attempts.',
        lockedBy: null,
        leaseExpiresAt: null,
      },
    },
  );

  let processed = 0;
  for (let i = 0; i < limit; i += 1) {
    if (isShuttingDown) break;
    const claimed = await claimJob(null);
    if (!claimed) break;
    await executeClaimedJob(claimed);
    processed += 1;
  }
  return processed;
};

const startJobWorker = ({ pollIntervalMs = DEFAULT_POLL_INTERVAL_MS }: { pollIntervalMs?: number } = {}) => {
  isShuttingDown = false;
  if (pollTimer) return;

  recoverAndDrainJobs().catch((err: unknown) => {
    logger.warn(`[JobQueue] Startup recovery failed: ${getErrorMessage(err, String(err))}`);
  });

  pollTimer = setInterval(() => {
    if (!isShuttingDown) {
      recoverAndDrainJobs().catch((err: unknown) => {
        logger.warn(`[JobQueue] Poll cycle failed: ${getErrorMessage(err, String(err))}`);
      });
    }
  }, pollIntervalMs);

  if (typeof pollTimer.unref === 'function') {
    pollTimer.unref();
  }
};

const stopJobWorker = () => {
  isShuttingDown = true;
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  for (const timer of activeRetryTimers) {
    clearTimeout(timer);
  }
  activeRetryTimers.clear();
};

const resetJobWorker = () => {
  stopJobWorker();
  isShuttingDown = false;
};

module.exports = {
  WORKER_ID,
  registerJobHandler,
  clearJobHandlers,
  enqueueJob,
  claimJob,
  executeClaimedJob,
  runJob,
  recoverAndDrainJobs,
  startJobWorker,
  stopJobWorker,
  resetJobWorker,
  retryJobSafely: async (jobId: JobId) => {
    const job = await BackgroundJob.findById(jobId);
    if (!job) return { found: false };
    if (!['failed', 'dead_letter'].includes(job.status)) {
      return { found: true, changed: false, job };
    }
    const updated = await BackgroundJob.findOneAndUpdate(
      { _id: jobId, status: { $in: ['failed', 'dead_letter'] } },
      {
        $set: {
          status: 'queued',
          nextRetryAt: null,
          lockedBy: null,
          leaseExpiresAt: null,
          lastError: '',
        },
      },
      { returnDocument: 'after' },
    );
    if (updated && !isShuttingDown) {
      setImmediate(() => runJob(updated._id).catch(() => {}));
    }
    return { found: true, changed: Boolean(updated), job: updated || job };
  },
};
