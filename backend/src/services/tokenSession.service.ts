import type { Types } from 'mongoose';

const crypto = require('crypto');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} = require('../utils/jwt.utils');
const { recordAuditEvent } = require('./audit.service');

const MAX_TOKENS_PER_USER = 10;

type TokenAudience = 'candidate' | 'admin';
type UserId = string | Types.ObjectId;

type RefreshTokenRecord = {
  tokenHash: string;
  familyId: string;
  audience: TokenAudience;
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
  replacedByHash: string | null;
  toObject?: () => RefreshTokenRecord;
};

type SessionUser = {
  _id: UserId;
  role?: string;
  isActive?: boolean;
  isBanned?: boolean;
  deletedAt?: Date | null;
  refreshTokens?: RefreshTokenRecord[];
  save?: (options?: { validateBeforeSave?: boolean }) => Promise<unknown>;
  changedPasswordAfter?: (issuedAt: number) => boolean;
};

type RefreshTokenPayload = {
  id: string;
  iat: number;
};

const hashToken = (token: string): string => crypto.createHash('sha256').update(String(token)).digest('hex');

const DURATION_UNITS_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const parseDurationMs = (rawValue: string | number | undefined, fallbackMs: number): number => {
  if (typeof rawValue === 'number' && Number.isFinite(rawValue) && rawValue > 0) {
    return rawValue * 1000;
  }
  const str = String(rawValue || '').trim();
  if (!str) return fallbackMs;
  if (/^\d+$/.test(str)) {
    return Number(str) * 1000;
  }
  const match = str.match(/^(\d+(?:\.\d+)?)\s*([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = DURATION_UNITS_MS[match[2].toLowerCase() as keyof typeof DURATION_UNITS_MS];
  if (!Number.isFinite(amount) || amount <= 0 || !unit) return fallbackMs;
  return Math.round(amount * unit);
};

const parseRefreshExpiryDate = (audience: TokenAudience): Date => {
  const defaultMs = audience === 'admin' ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
  const configured = audience === 'admin'
    ? process.env.ADMIN_JWT_REFRESH_EXPIRE
    : process.env.JWT_REFRESH_EXPIRE;
  return new Date(Date.now() + parseDurationMs(configured, defaultMs));
};

const pruneRefreshTokens = (tokens: RefreshTokenRecord[] = []): RefreshTokenRecord[] => {
  const now = Date.now();
  return tokens
    .filter((entry) => entry && entry.expiresAt && new Date(entry.expiresAt).getTime() > now)
    .slice(-MAX_TOKENS_PER_USER);
};

/**
 * Issue a new access + refresh token pair and persist the hashed refresh token.
 */
const issueSessionTokens = async (user: SessionUser, audience: TokenAudience = 'candidate') => {
  const accessToken = generateAccessToken(user._id, audience);
  const refreshToken = generateRefreshToken(user._id, audience);
  const tokenHash = hashToken(refreshToken);
  const familyId = crypto.randomUUID();
  const expiresAt = parseRefreshExpiryDate(audience);

  if (typeof user.save === 'function') {
    const existing = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
    user.refreshTokens = pruneRefreshTokens([
      ...existing,
      { tokenHash, familyId, audience, expiresAt, createdAt: new Date(), revokedAt: null, replacedByHash: null },
    ]);
    await user.save({ validateBeforeSave: false });
  } else if (typeof User.updateOne === 'function' && user._id) {
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          refreshTokens: {
            $each: [{ tokenHash, familyId, audience, expiresAt, createdAt: new Date(), revokedAt: null, replacedByHash: null }],
            $slice: -MAX_TOKENS_PER_USER,
          },
        },
      },
    );
  }

  return { accessToken, refreshToken };
};

/**
 * Rotate a refresh token with reuse detection.
 * If a previously rotated/revoked token is reused, revoke the entire token family.
 */
const rotateRefreshToken = async (rawRefreshToken: string, audience: TokenAudience = 'candidate', req: unknown = null) => {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is required.', 400);
  }

  let decoded: RefreshTokenPayload;
  try {
    decoded = verifyRefreshToken(rawRefreshToken, audience) as RefreshTokenPayload;
  } catch {
    throw new AppError('Invalid or expired refresh token.', 401);
  }

  const user = await User.findById(decoded.id).select('+passwordChangedAt +refreshTokens') as SessionUser | null;
  if (!user) {
    throw new AppError(audience === 'admin' ? 'Admin account no longer exists.' : 'User no longer exists.', 401);
  }

  if (user.deletedAt || !user.isActive || user.isBanned) {
    throw new AppError('Your account cannot be refreshed.', 403);
  }

  if (typeof user.changedPasswordAfter === 'function' && user.changedPasswordAfter(decoded.iat)) {
    throw new AppError('Password recently changed. Please log in again.', 401);
  }

  const tokenHash = hashToken(rawRefreshToken);
  const tokens = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
  const matched = tokens.find((entry) => entry.tokenHash === tokenHash && entry.audience === audience);

  if (tokens.length > 0 && !matched) {
    throw new AppError('Refresh token is no longer valid. Please log in again.', 401);
  }

  if (matched?.revokedAt) {
    // Reuse detected! Revoke entire family for this audience.
    const now = new Date();
    user.refreshTokens = tokens.map((entry) =>
      entry.familyId === matched.familyId && entry.audience === audience && !entry.revokedAt
        ? { ...entry.toObject?.() ?? entry, revokedAt: now }
        : entry,
    );
    if (typeof user.save === 'function') {
      await user.save({ validateBeforeSave: false });
    }
    await recordAuditEvent({
      category: 'security',
      action: 'REFRESH_TOKEN_REUSE_DETECTED',
      status: 'warning',
      outcome: 'denied',
      actorId: user._id,
      actorRole: user.role,
      targetType: 'User',
      targetId: user._id,
      details: `Refresh token reuse detected for ${audience} session; token family revoked.`,
      req,
    });
    throw new AppError('Refresh token reuse detected. Please log in again.', 401);
  }

  if (matched && new Date(matched.expiresAt).getTime() <= Date.now()) {
    throw new AppError('Refresh token has expired. Please log in again.', 401);
  }

  const newAccessToken = generateAccessToken(user._id, audience);
  const newRefreshToken = generateRefreshToken(user._id, audience);
  const newHash = hashToken(newRefreshToken);
  const familyId = matched?.familyId || crypto.randomUUID();
  const expiresAt = parseRefreshExpiryDate(audience);
  const now = new Date();

  if (typeof user.save === 'function') {
    const updatedTokens = tokens.map((entry) => {
      if (entry.tokenHash === tokenHash && entry.audience === audience) {
        return {
          ...(entry.toObject ? entry.toObject() : entry),
          revokedAt: now,
          replacedByHash: newHash,
        };
      }
      return entry;
    });
    updatedTokens.push({
      tokenHash: newHash,
      familyId,
      audience,
      expiresAt,
      createdAt: now,
      revokedAt: null,
      replacedByHash: null,
    });
    user.refreshTokens = pruneRefreshTokens(updatedTokens);
    await user.save({ validateBeforeSave: false });
  }

  return { user, accessToken: newAccessToken, refreshToken: newRefreshToken };
};

/**
 * Revoke a specific refresh token or its entire family (or all audience tokens if no token provided).
 */
const revokeRefreshToken = async (
  userId: UserId | null | undefined,
  rawRefreshToken: string | null | undefined,
  audience: TokenAudience = 'candidate',
  { revokeFamily = false }: { revokeFamily?: boolean } = {},
) => {
  if (!userId && !rawRefreshToken) return;

  let targetUserId = userId;
  if (!targetUserId && rawRefreshToken) {
    try {
      const decoded = verifyRefreshToken(rawRefreshToken, audience) as RefreshTokenPayload;
      targetUserId = decoded.id;
    } catch {
      return;
    }
  }

  const user = await User.findById(targetUserId).select('+refreshTokens') as SessionUser | null;
  if (!user || !Array.isArray(user.refreshTokens)) return;

  const now = new Date();
  const tokenHash = rawRefreshToken ? hashToken(rawRefreshToken) : null;
  const matchedEntry = tokenHash
    ? user.refreshTokens.find((entry) => entry.tokenHash === tokenHash && entry.audience === audience)
    : null;
  const targetFamilyId = revokeFamily ? matchedEntry?.familyId : null;

  user.refreshTokens = user.refreshTokens.map((entry) => {
    const plain = entry.toObject ? entry.toObject() : entry;
    if (plain.audience !== audience || plain.revokedAt) return plain;
    if (!tokenHash) {
      return { ...plain, revokedAt: now };
    }
    if (targetFamilyId && plain.familyId === targetFamilyId) {
      return { ...plain, revokedAt: now };
    }
    if (plain.tokenHash === tokenHash) {
      return { ...plain, revokedAt: now };
    }
    return plain;
  });

  if (typeof user.save === 'function') {
    await user.save({ validateBeforeSave: false });
  }
};

module.exports = {
  issueSessionTokens,
  rotateRefreshToken,
  revokeRefreshToken,
  hashToken,
  parseDurationMs,
  parseRefreshExpiryDate,
};
