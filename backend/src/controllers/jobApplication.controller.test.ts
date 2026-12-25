const mongoose = require('mongoose');
const JobApplication = require('../models/JobApplication.model');
const Resume = require('../models/Resume.model');
const Session = require('../models/Session.model');
const controller = require('./jobApplication.controller');

jest.mock('../models/JobApplication.model', () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
  create: jest.fn(),
  findOne: jest.fn(),
  findOneAndDelete: jest.fn(),
}));
jest.mock('../models/Resume.model', () => ({ exists: jest.fn() }));
jest.mock('../models/Session.model', () => ({ countDocuments: jest.fn() }));
jest.mock('../models/User.model', () => ({ findById: jest.fn() }));

describe('job application controller', () => {
  afterEach(() => jest.clearAllMocks());

  it('scopes application searches to the authenticated user and treats search input literally', async () => {
    const userId = new mongoose.Types.ObjectId();
    const findQuery = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    JobApplication.find.mockReturnValue(findQuery);
    JobApplication.countDocuments.mockResolvedValue(0);
    JobApplication.aggregate.mockResolvedValue([]);
    const res = { json: jest.fn() };

    await controller.getApplications({
      user: { _id: userId },
      query: { status: 'interview', search: 'A.*(B)', page: '1', limit: '25' },
    }, res, jest.fn());

    const filter = JobApplication.find.mock.calls[0][0];
    expect(filter.userId).toBe(userId);
    expect(filter.status).toBe('interview');
    expect(filter.$or[0].companyName).toEqual(/A\.\*\(B\)/i);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, applications: [] }));
  });

  it('returns 404 for an application not owned by the authenticated user', async () => {
    const userId = new mongoose.Types.ObjectId();
    const applicationId = new mongoose.Types.ObjectId().toString();
    JobApplication.findOne.mockResolvedValue(null);
    const next = jest.fn();

    await controller.getApplication({
      user: { _id: userId },
      params: { id: applicationId },
    }, {}, next);

    expect(JobApplication.findOne).toHaveBeenCalledWith({ _id: applicationId, userId });
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 404 });
  });

  it("rejects linking another candidate's resume", async () => {
    const userId = new mongoose.Types.ObjectId();
    const resumeId = new mongoose.Types.ObjectId().toString();
    Resume.exists.mockResolvedValue(null);

    await expect(controller.createApplication({
      user: { _id: userId },
      body: { companyName: 'Example Co', jobTitle: 'Engineer', resumeId },
    }, { status: jest.fn().mockReturnThis(), json: jest.fn() }, jest.fn()))
      .rejects.toMatchObject({ statusCode: 400 });

    expect(Resume.exists).toHaveBeenCalledWith({ _id: resumeId, userId });
    expect(JobApplication.create).not.toHaveBeenCalled();
  });

  it('reports analytics only from actual status counts', async () => {
    const userId = new mongoose.Types.ObjectId();
    const findQuery = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    JobApplication.find.mockReturnValue(findQuery);
    JobApplication.countDocuments
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(2);
    JobApplication.aggregate
      .mockResolvedValueOnce([
        { _id: 'applied', count: 4 },
        { _id: 'assessment', count: 2 },
        { _id: 'interview', count: 2 },
        { _id: 'offer', count: 1 },
        { _id: 'rejected', count: 1 },
      ])
      .mockResolvedValueOnce([]);

    const res = { json: jest.fn() };
    await controller.getApplications(
      { user: { _id: userId }, query: { page: '1', limit: '25' } },
      res,
      jest.fn(),
    );

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      analytics: expect.objectContaining({
        totalApplications: 10,
        assessmentsReceived: 2,
        interviewsScheduled: 3,
        offersReceived: 1,
        rejections: 1,
        pendingResponses: 8,
      }),
    }));
  });
});
