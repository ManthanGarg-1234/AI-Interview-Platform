jest.mock('../models/Session.model', () => ({
  findOne: jest.fn(),
}));

const Session = require('../models/Session.model');
const { createShareLink, getPublicReportByToken } = require('./shareReport.controller');

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn(),
});

describe('shareReport.controller privacy', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('creates a public link with a 30-day expiration', async () => {
    const session = {
      shareToken: null,
      isPubliclyShared: false,
      sharedAt: null,
      shareExpiresAt: null as Date | null,
      save: jest.fn().mockResolvedValue(true),
    };
    Session.findOne.mockResolvedValue(session);
    const res = createResponse();

    await createShareLink({ params: { id: 'session-1' }, user: { _id: 'user-1' } }, res, jest.fn());

    expect(session.isPubliclyShared).toBe(true);
    expect(session.shareExpiresAt).toBeInstanceOf(Date);
    if (!session.shareExpiresAt) throw new Error('Expected the generated share to expire.');
    expect(session.shareExpiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);
    expect(res.json.mock.calls[0][0].data.shareExpiresAt).toBe(session.shareExpiresAt);
  });

  test('requires a non-expired public share when resolving a token', async () => {
    Session.findOne.mockReturnValue({
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(null),
    });
    const next = jest.fn();
    const res = createResponse();

    await getPublicReportByToken({ params: { token: 'a'.repeat(36) } }, res, next);

    expect(Session.findOne).toHaveBeenCalledWith(expect.objectContaining({
      shareToken: 'a'.repeat(36),
      isPubliclyShared: true,
      $or: expect.any(Array),
    }));
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });
});
