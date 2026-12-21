jest.mock('../models/User.model', () => ({
  findById: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock('./audit.service', () => ({
  recordAuditEvent: jest.fn().mockResolvedValue(null),
}));

const User = require('../models/User.model');
const { verifyAccessToken, validateJwtConfiguration } = require('../utils/jwt.utils');
const {
  issueSessionTokens,
  rotateRefreshToken,
  revokeRefreshToken,
  hashToken,
  parseDurationMs,
  parseRefreshExpiryDate,
} = require('./tokenSession.service');

type RefreshTokenFixture = {
  tokenHash: string;
  familyId: string;
  audience: 'candidate' | 'admin';
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
  replacedByHash: string | null;
};

describe('B01 token separation, rotation, reuse detection, and revocation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'candidate-access-secret-32-chars-min';
    process.env.JWT_REFRESH_SECRET = 'candidate-refresh-secret-32-chars-min';
    process.env.ADMIN_JWT_SECRET = 'admin-access-secret-32-chars-min';
    process.env.ADMIN_JWT_REFRESH_SECRET = 'admin-refresh-secret-32-chars-min';
  });

  test('candidate and admin access tokens are isolated by secret and audience', async () => {
    const user = { _id: 'u-1', refreshTokens: [] as RefreshTokenFixture[], save: jest.fn().mockResolvedValue(true) };
    const candidateTokens = await issueSessionTokens(user, 'candidate');
    const adminTokens = await issueSessionTokens(user, 'admin');

    expect(() => verifyAccessToken(candidateTokens.accessToken, 'candidate')).not.toThrow();
    expect(() => verifyAccessToken(candidateTokens.accessToken, 'admin')).toThrow();
    expect(() => verifyAccessToken(adminTokens.accessToken, 'admin')).not.toThrow();
    expect(() => verifyAccessToken(adminTokens.accessToken, 'candidate')).toThrow();
  });

  test('rotateRefreshToken issues new pair and revokes previous token; reuse revokes family', async () => {
    const userDoc = {
      _id: 'u-2',
      role: 'candidate',
      isActive: true,
      isBanned: false,
      deletedAt: null,
      refreshTokens: [] as RefreshTokenFixture[],
      changedPasswordAfter: () => false,
      save: jest.fn().mockResolvedValue(true),
    };

    const initial = await issueSessionTokens(userDoc, 'candidate');
    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(userDoc) });

    const rotated = await rotateRefreshToken(initial.refreshToken, 'candidate');
    expect(rotated.accessToken).toBeTruthy();
    expect(rotated.refreshToken).toBeTruthy();
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);

    const oldEntry = userDoc.refreshTokens.find((t) => t.tokenHash === hashToken(initial.refreshToken));
    expect(oldEntry?.revokedAt).toBeTruthy();

    // Reusing initial.refreshToken must fail and revoke the rotated token in the same family
    await expect(rotateRefreshToken(initial.refreshToken, 'candidate')).rejects.toThrow(
      /reuse detected/i,
    );
    const newEntry = userDoc.refreshTokens.find((t) => t.tokenHash === hashToken(rotated.refreshToken));
    expect(newEntry?.revokedAt).toBeTruthy();
  });

  test('revokeRefreshToken revokes entire family on logout when revokeFamily is true', async () => {
    const userDoc = {
      _id: 'u-3',
      refreshTokens: [] as RefreshTokenFixture[],
      save: jest.fn().mockResolvedValue(true),
    };
    const tokens = await issueSessionTokens(userDoc, 'candidate');
    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(userDoc) });

    await revokeRefreshToken('u-3', tokens.refreshToken, 'candidate', { revokeFamily: true });
    expect(userDoc.refreshTokens[0].revokedAt).toBeTruthy();
  });

  test('parseDurationMs and parseRefreshExpiryDate respect configured expiry strings', () => {
    expect(parseDurationMs('12h', 1000)).toBe(12 * 60 * 60 * 1000);
    expect(parseDurationMs('14d', 1000)).toBe(14 * 24 * 60 * 60 * 1000);

    process.env.ADMIN_JWT_REFRESH_EXPIRE = '2d';
    const now = Date.now();
    const expiry = parseRefreshExpiryDate('admin').getTime();
    expect(expiry - now).toBeGreaterThanOrEqual(2 * 24 * 60 * 60 * 1000 - 1000);
    expect(expiry - now).toBeLessThanOrEqual(2 * 24 * 60 * 60 * 1000 + 2000);
  });

  test('validateJwtConfiguration fails fast in production when admin secrets are missing or shared', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    process.env.ADMIN_JWT_SECRET = process.env.JWT_SECRET;

    expect(() => validateJwtConfiguration()).toThrow(/distinct from JWT_SECRET/i);

    delete process.env.ADMIN_JWT_SECRET;
    expect(() => validateJwtConfiguration()).toThrow(/ADMIN_JWT_SECRET/i);

    process.env.NODE_ENV = prevEnv;
  });
});
