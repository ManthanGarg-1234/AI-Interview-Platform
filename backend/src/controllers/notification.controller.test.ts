jest.mock('../models/JobApplication.model', () => ({ find: jest.fn() }));
jest.mock('../models/Notification.model', () => ({
  bulkWrite: jest.fn().mockResolvedValue({}),
  find: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock('../models/User.model', () => ({
  findById: jest.fn(),
}));
jest.mock('../models/PreparationPlan.model', () => ({ find: jest.fn() }));
jest.mock('../services/notification.service', () => ({ enqueueNotification: jest.fn().mockResolvedValue(null) }));

const JobApplication = require('../models/JobApplication.model');
const Notification = require('../models/Notification.model');
const User = require('../models/User.model');
const PreparationPlan = require('../models/PreparationPlan.model');
const { syncApplicationNotifications, getNotifications } = require('./notification.controller');

describe('notification.controller deduplication', () => {
  beforeEach(() => jest.clearAllMocks());

  test('uses deterministic dedupeKey upserts to prevent duplicate reminders', async () => {
    PreparationPlan.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    const soon = new Date(Date.now() + 6 * 60 * 60 * 1000);
    JobApplication.find.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue([
          {
            _id: 'app-1',
            companyName: 'Acme Corp',
            jobTitle: 'Backend Engineer',
            reminderAt: soon,
            deadline: null,
            interviewSchedule: [{ _id: 'round-1', roundName: 'System Design', scheduledAt: soon, status: 'scheduled' }],
          },
        ]),
      }),
    });
    Notification.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({ limit: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) }) }),
    });
    User.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          notificationPreferences: { applicationReminders: true },
        }),
      }),
    });

    await syncApplicationNotifications('user-1');
    expect(Notification.bulkWrite).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          updateOne: expect.objectContaining({
            filter: expect.objectContaining({ userId: 'user-1', dedupeKey: expect.stringContaining('followup:app-1:') }),
          }),
        }),
      ]),
      { ordered: false }
    );

    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await getNotifications({ user: { _id: 'user-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
