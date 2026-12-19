const os = require('os');
const crypto = require('crypto');
const BackgroundJob = require('../models/BackgroundJob.model');
const logger = require('../config/logger');

const WORKER_ID = `${os.hostname()}-${process.pid}-${crypto.randomUUID().slice(0, 6)}`;
const DEFAULT_LEASE_MS = Number(process.env.JOB_LEASE_MS) || 120_000;
const DEFAULT_POLL_INTERVAL_MS = Number(process.env.JOB_POLL_INTERVAL_MS) || 5000;

const handlers = new Map();
let pollTimer = null;
let isShuttingDown = false;
const activeRetryTimers = new Set();

const registerJobHandler = (type, fn) => {
  handlers.set(type, fn);
};

const clearJobHandlers = () => {
  handlers.clear();
};

const withTimeout = (promise, timeoutMs) => {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Background job timed out after ${timeoutMs}ms.`);
      err.code = 'JOB_TIMEOUT';
      reject(err);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const computeBackoffMs = (attempts) => Math.min(60_000, 1000 * (2 ** Math.max(1, attempts)));

/**
 * Atomically claim the next eligible job (or a specific jobId) using findOneAndUpdate.
 * Guarantees only one worker can hold the lease for a job at a time.
 */
const claimJob = async (jobId = null) => {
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
const executeClaimedJob = async (job) => {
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
  } catch (error) {
    const message = String(error?.message || 'Job execution failed').slice(0, 2000);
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

const runJob = async (jobId) => {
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
} = {}) => {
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
  } catch (err) {
    if (err?.code === 11000 && idempotencyKey) {
      const existing = await BackgroundJob.findOne({ idempotencyKey });
      if (existing) return { job: existing, deduplicated: true };
    }
    throw err;
  }

  if (!isShuttingDown) {
    setImmediate(() => {
      runJob(job._id).catch((err) => {
        logger.warn(`[JobQueue] Unhandled error running job ${job._id}: ${err.message}`);
      });
    });
  }

  return { job, deduplicated: false };
};

/**
 * Recover interrupted jobs (expired leases) and process pending/due jobs after restart.
 */
const recoverAndDrainJobs = async ({ limit = 10 } = {}) => {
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

const startJobWorker = ({ pollIntervalMs = DEFAULT_POLL_INTERVAL_MS } = {}) => {
  isShuttingDown = false;
  if (pollTimer) return;

  recoverAndDrainJobs().catch((err) => {
    logger.warn(`[JobQueue] Startup recovery failed: ${err.message}`);
  });

  pollTimer = setInterval(() => {
    if (!isShuttingDown) {
      recoverAndDrainJobs().catch((err) => {
        logger.warn(`[JobQueue] Poll cycle failed: ${err.message}`);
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
};
