jest.mock('../models/User.model', () => ({ find: jest.fn() }));
jest.mock('../models/Session.model', () => ({ find: jest.fn(), findById: jest.fn(), countDocuments: jest.fn() }));
jest.mock('../models/Resume.model', () => ({ find: jest.fn() }));
jest.mock('../models/SupportCase.model', () => ({ find: jest.fn(), countDocuments: jest.fn() }));
jest.mock('../models/Transaction.model', () => ({ find: jest.fn() }));
jest.mock('../models/AuditLog.model', () => ({ find: jest.fn() }));
jest.mock('../models/BackgroundJob.model', () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
}));

const BackgroundJob = require('../models/BackgroundJob.model');
const { getBackgroundJobs } = require('./adminOps.controller');
const { requirePermission } = require('../middleware/rbac');

describe('adminOps.controller background job monitoring', () => {
  beforeEach(() => jest.clearAllMocks());

  test('getBackgroundJobs strips sensitive payload and returns status counts', async () => {
    const mockLean = jest.fn().mockResolvedValue([
      { _id: 'job-1', type: 'session_evaluation', status: 'completed', attempts: 1, maxAttempts: 3 },
    ]);
    const mockLimit = jest.fn(() => ({ lean: mockLean }));
    const mockSort = jest.fn(() => ({ limit: mockLimit }));
    const mockSelect = jest.fn(() => ({ sort: mockSort }));
    BackgroundJob.find.mockReturnValue({ select: mockSelect });
    BackgroundJob.countDocuments
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);

    const req = { query: { status: 'completed' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await getBackgroundJobs(req, res);

    expect(BackgroundJob.find).toHaveBeenCalledWith({ status: 'completed' });
    expect(mockSelect).toHaveBeenCalledWith('-payload');
    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.data.counts).toEqual({
      queued: 2,
      running: 1,
      completed: 10,
      failed: 1,
      dead_letter: 0,
    });
  });

  test('requires view:analytics permission for admin job monitoring', () => {
    const next = jest.fn();
    requirePermission('view:analytics')({ admin: { role: 'support' } }, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });
});
