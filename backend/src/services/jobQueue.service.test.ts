jest.mock('../models/BackgroundJob.model', () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  updateMany: jest.fn(),
  create: jest.fn(),
}));

const BackgroundJob = require('../models/BackgroundJob.model');
const {
  enqueueJob,
  registerJobHandler,
  clearJobHandlers,
  claimJob,
  runJob,
  recoverAndDrainJobs,
  stopJobWorker,
  resetJobWorker,
} = require('./jobQueue.service');

describe('jobQueue.service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearJobHandlers();
    resetJobWorker();
  });

  afterEach(() => {
    stopJobWorker();
  });

  test('deduplicates jobs with an active, failed, or completed idempotencyKey', async () => {
    const existing = { _id: 'job-1', status: 'completed' };
    BackgroundJob.findOne.mockResolvedValue(existing);

    const result = await enqueueJob({
      type: 'session_evaluation',
      idempotencyKey: 'session:123',
    });

    expect(result.deduplicated).toBe(true);
    expect(result.job).toBe(existing);
    expect(BackgroundJob.create).not.toHaveBeenCalled();
  });

  test('handles concurrent duplicate key race (11000) without creating duplicate jobs', async () => {
    BackgroundJob.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ _id: 'job-race', status: 'queued' });
    BackgroundJob.create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 11000 }));

    const result = await enqueueJob({
      type: 'session_evaluation',
      idempotencyKey: 'session:race',
    });

    expect(result.deduplicated).toBe(true);
    expect(result.job._id).toBe('job-race');
  });

  test('atomically claims eligible job with lock and lease expiration', async () => {
    const claimed = { _id: 'job-claim', type: 'session_evaluation', status: 'running', attempts: 1 };
    BackgroundJob.findOneAndUpdate.mockResolvedValue(claimed);

    const res = await claimJob('job-claim');

    expect(res).toBe(claimed);
    expect(BackgroundJob.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'job-claim', $or: expect.any(Array) }),
      expect.objectContaining({
        $set: expect.objectContaining({
          status: 'running',
          lockedBy: expect.any(String),
          leaseExpiresAt: expect.any(Date),
        }),
        $inc: { attempts: 1 },
      }),
      expect.objectContaining({ returnDocument: 'after' }),
    );
  });

  test('schedules retry with exponential backoff on transient failure before maxAttempts', async () => {
    registerJobHandler('retry_job', async () => {
      throw new Error('Temporary AI outage');
    });

    const claimed = {
      _id: 'job-retry',
      type: 'retry_job',
      status: 'running',
      attempts: 1,
      maxAttempts: 3,
      payload: {},
    };
    BackgroundJob.findOneAndUpdate.mockResolvedValue(claimed);
    BackgroundJob.findByIdAndUpdate.mockResolvedValue({ ...claimed, status: 'failed' });

    const result = await runJob('job-retry');

    expect(result.status).toBe('failed');
    expect(BackgroundJob.findByIdAndUpdate).toHaveBeenCalledWith(
      'job-retry',
      expect.objectContaining({
        $set: expect.objectContaining({
          status: 'failed',
          lastError: 'Temporary AI outage',
          nextRetryAt: expect.any(Date),
          lockedBy: null,
          leaseExpiresAt: null,
        }),
      }),
      { returnDocument: 'after' },
    );
  });

  test('moves job to dead_letter when attempts reach maxAttempts', async () => {
    registerJobHandler('failing_job', async () => {
      throw new Error('Upstream failure');
    });

    const claimed = {
      _id: 'job-2',
      type: 'failing_job',
      status: 'running',
      attempts: 3,
      maxAttempts: 3,
      payload: {},
    };
    BackgroundJob.findOneAndUpdate.mockResolvedValue(claimed);
    BackgroundJob.findByIdAndUpdate.mockResolvedValue({ ...claimed, status: 'dead_letter' });

    const result = await runJob('job-2');

    expect(result.status).toBe('dead_letter');
    expect(BackgroundJob.findByIdAndUpdate).toHaveBeenCalledWith(
      'job-2',
      expect.objectContaining({
        $set: expect.objectContaining({
          status: 'dead_letter',
          lastError: 'Upstream failure',
          lockedBy: null,
          leaseExpiresAt: null,
        }),
      }),
      { returnDocument: 'after' },
    );
  });

  test('recoverAndDrainJobs dead-letters exhausted stale leases and processes pending jobs', async () => {
    const handler = jest.fn().mockResolvedValue(true);
    registerJobHandler('session_evaluation', handler);

    BackgroundJob.updateMany.mockResolvedValue({ modifiedCount: 1 });
    BackgroundJob.findOneAndUpdate
      .mockResolvedValueOnce({
        _id: 'job-stale',
        type: 'session_evaluation',
        status: 'running',
        attempts: 2,
        maxAttempts: 3,
        payload: { sessionId: 'sess-1' },
      })
      .mockResolvedValueOnce(null);
    BackgroundJob.findByIdAndUpdate.mockResolvedValue({ _id: 'job-stale', status: 'completed' });

    const processed = await recoverAndDrainJobs({ limit: 5 });

    expect(BackgroundJob.updateMany).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ sessionId: 'sess-1' }, expect.any(Object));
    expect(processed).toBe(1);
  });
});
