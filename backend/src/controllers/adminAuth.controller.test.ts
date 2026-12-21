jest.mock('../models/User.model', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
}));
jest.mock('../services/audit.service', () => ({
  recordAuditEvent: jest.fn().mockResolvedValue(null),
}));

const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const { recordAuditEvent } = require('../services/audit.service');
const { adminLogout } = require('./adminAuth.controller');
const { issueSessionTokens, hashToken } = require('../services/tokenSession.service');

describe('adminAuth.controller logout security', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'candidate-access-secret-32-chars-min';
    process.env.JWT_REFRESH_SECRET = 'candidate-refresh-secret-32-chars-min';
    process.env.ADMIN_JWT_SECRET = 'admin-access-secret-32-chars-min';
    process.env.ADMIN_JWT_REFRESH_SECRET = 'admin-refresh-secret-32-chars-min';
  });

  test('rejects candidate tokens on admin logout', async () => {
    const candidateAccess = jwt.sign(
      { id: 'cand-1', aud: 'candidate' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' },
    );
    const req = {
      headers: { authorization: `Bearer ${candidateAccess}` },
      body: {},
    };
    const next = jest.fn();

    await adminLogout(req, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  test('allows expired admin access token during logout, revokes family, and logs ADMIN_LOGOUT', async () => {
    const adminDoc = {
      _id: 'admin-1',
      email: 'admin@hirepulse.local',
      role: 'super_admin',
      refreshTokens: [] as { tokenHash: string; revokedAt?: Date | null }[],
      save: jest.fn().mockResolvedValue(true),
    };
    const tokens = await issueSessionTokens(adminDoc, 'admin');
    const expiredAdminAccess = jwt.sign(
      { id: 'admin-1', aud: 'admin', exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.ADMIN_JWT_SECRET,
    );

    User.findById
      .mockResolvedValueOnce(adminDoc)
      .mockReturnValueOnce({ select: jest.fn().mockResolvedValue(adminDoc) });

    const req = {
      headers: { authorization: `Bearer ${expiredAdminAccess}` },
      body: { refreshToken: tokens.refreshToken },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await adminLogout(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    const entry = adminDoc.refreshTokens.find((t) => t.tokenHash === hashToken(tokens.refreshToken));
    expect(entry).toBeDefined();
    expect(entry?.revokedAt).toBeTruthy();
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ADMIN_LOGOUT',
        actorId: 'admin-1',
        actorRole: 'super_admin',
      }),
    );
  });
});
