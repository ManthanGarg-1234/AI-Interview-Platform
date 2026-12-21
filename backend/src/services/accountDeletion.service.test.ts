jest.mock('../models/User.model', () => ({ find: jest.fn(), deleteOne: jest.fn() }));
jest.mock('../models/Interview.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/Session.model', () => ({ find: jest.fn(), deleteMany: jest.fn() }));
jest.mock('../models/Resume.model', () => ({ find: jest.fn(), deleteMany: jest.fn() }));
jest.mock('../models/PracticeProgress.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/PreparationPlan.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/JobApplication.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/CopilotConversation.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/Notification.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/ReadinessSnapshot.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/SkillEvidence.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/SkillMastery.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/TechnicalAssessment.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/SupportCase.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../models/BackgroundJob.model', () => ({ deleteMany: jest.fn() }));
jest.mock('../config/cloudinary', () => ({
  isCloudinaryConfigured: jest.fn(),
  uploader: { destroy: jest.fn() },
}));
jest.mock('../config/logger', () => ({ error: jest.fn() }));

const User = require('../models/User.model');
const Session = require('../models/Session.model');
const Resume = require('../models/Resume.model');
const cloudinary = require('../config/cloudinary');
const { purgeExpiredAccountRequests } = require('./accountDeletion.service');

const queryResult = (result: unknown) => ({
  select: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(result),
});

describe('accountDeletion.service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.find.mockReturnValue(queryResult([{ _id: 'candidate-1', avatarPublicId: 'avatar-1' }]));
    Resume.find.mockReturnValue(queryResult([{ publicId: 'resume-1' }]));
    Session.find.mockReturnValue(queryResult([{ _id: 'session-1' }]));
    User.deleteOne.mockResolvedValue({ deletedCount: 1 });
    cloudinary.isCloudinaryConfigured.mockReturnValue(true);
    cloudinary.uploader.destroy.mockResolvedValue({ result: 'ok' });
  });

  it('purges expired candidates, their stored assets, and their user-owned records', async () => {
    const now = new Date('2026-03-01T00:00:00.000Z');
    const result = await purgeExpiredAccountRequests({ now });

    expect(User.find).toHaveBeenCalledWith({
      role: 'candidate',
      accountDeletionRequestedAt: { $lte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) },
    });
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith('resume-1', { resource_type: 'raw' });
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith('avatar-1', { resource_type: 'image' });
    expect(Session.deleteMany).toHaveBeenCalledWith({ userId: 'candidate-1' });
    expect(User.deleteOne).toHaveBeenCalledWith({
      _id: 'candidate-1',
      accountDeletionRequestedAt: { $lte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) },
    });
    expect(result).toEqual({ eligible: 1, purged: 1 });
  });

  it('keeps account data when external assets cannot be deleted', async () => {
    cloudinary.isCloudinaryConfigured.mockReturnValue(false);

    const result = await purgeExpiredAccountRequests({ now: new Date('2026-03-01T00:00:00.000Z') });

    expect(result).toEqual({ eligible: 1, purged: 0 });
    expect(Session.deleteMany).not.toHaveBeenCalled();
    expect(User.deleteOne).not.toHaveBeenCalled();
  });
});
