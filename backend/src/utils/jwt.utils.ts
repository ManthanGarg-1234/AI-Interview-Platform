const crypto = require('crypto');
const jwt = require('jsonwebtoken');
import type { Response } from 'express';
import type { Types } from 'mongoose';

type Audience = 'candidate' | 'admin';
type SameSitePolicy = 'lax' | 'strict' | 'none';
type TokenPair = { accessToken: string; refreshToken: string };
type AuthResponseUser = {
  _id: string | Types.ObjectId;
  name: string;
  email: string;
  role: string;
  avatar: string | null;
  totalSessions: number;
  createdAt: Date;
};

const isProduction = () => process.env.NODE_ENV === 'production';

const getAuthCookieSameSite = (): SameSitePolicy => {
  const configured = process.env.AUTH_COOKIE_SAME_SITE?.toLowerCase();
  if (configured) {
    if (configured !== 'lax' && configured !== 'strict' && configured !== 'none') {
      throw new Error('AUTH_COOKIE_SAME_SITE must be lax, strict, or none.');
    }
    return configured;
  }
  return isProduction() ? 'none' : 'lax';
};

const getCandidateAccessSecret = () => process.env.JWT_SECRET;
const getCandidateRefreshSecret = () => process.env.JWT_REFRESH_SECRET;

const getAdminAccessSecret = () => {
  if (process.env.ADMIN_JWT_SECRET) return process.env.ADMIN_JWT_SECRET;
  if (isProduction()) {
    throw new Error('ADMIN_JWT_SECRET must be explicitly configured in production.');
  }
  return process.env.JWT_SECRET ? `${process.env.JWT_SECRET}::admin-access` : undefined;
};

const getAdminRefreshSecret = () => {
  if (process.env.ADMIN_JWT_REFRESH_SECRET) return process.env.ADMIN_JWT_REFRESH_SECRET;
  if (isProduction()) {
    throw new Error('ADMIN_JWT_REFRESH_SECRET must be explicitly configured in production.');
  }
  return process.env.JWT_REFRESH_SECRET ? `${process.env.JWT_REFRESH_SECRET}::admin-refresh` : undefined;
};

/**
 * Validate JWT configuration at startup (fails fast in production if secrets are missing or shared).
 */
const validateJwtConfiguration = () => {
  if (!isProduction()) return;

  const required = [
    ['JWT_SECRET', process.env.JWT_SECRET],
    ['JWT_REFRESH_SECRET', process.env.JWT_REFRESH_SECRET],
    ['ADMIN_JWT_SECRET', process.env.ADMIN_JWT_SECRET],
    ['ADMIN_JWT_REFRESH_SECRET', process.env.ADMIN_JWT_REFRESH_SECRET],
  ];

  for (const [name, value] of required) {
    if (!value || String(value).trim().length < 32) {
      throw new Error(`${name} must be configured with at least 32 characters in production.`);
    }
  }

  if (process.env.ADMIN_JWT_SECRET === process.env.JWT_SECRET) {
    throw new Error('ADMIN_JWT_SECRET must be distinct from JWT_SECRET in production.');
  }

  if (process.env.ADMIN_JWT_REFRESH_SECRET === process.env.JWT_REFRESH_SECRET) {
    throw new Error('ADMIN_JWT_REFRESH_SECRET must be distinct from JWT_REFRESH_SECRET in production.');
  }
};

const generateAccessToken = (userId: string | Types.ObjectId, audience: Audience = 'candidate'): string => {
  const secret = audience === 'admin' ? getAdminAccessSecret() : getCandidateAccessSecret();
  return jwt.sign({ id: userId, aud: audience, jti: crypto.randomUUID() }, secret, {
    expiresIn: audience === 'admin' ? (process.env.ADMIN_JWT_EXPIRE || process.env.JWT_EXPIRE || '8h') : (process.env.JWT_EXPIRE || '15m'),
  });
};

const generateRefreshToken = (userId: string | Types.ObjectId, audience: Audience = 'candidate'): string => {
  const secret = audience === 'admin' ? getAdminRefreshSecret() : getCandidateRefreshSecret();
  return jwt.sign({ id: userId, aud: audience, jti: crypto.randomUUID() }, secret, {
    expiresIn: audience === 'admin' ? (process.env.ADMIN_JWT_REFRESH_EXPIRE || '7d') : (process.env.JWT_REFRESH_EXPIRE || '30d'),
  });
};

const verifyAccessToken = (
  token: string,
  audience: Audience = 'candidate',
  { ignoreExpiration = false }: { ignoreExpiration?: boolean } = {},
) => {
  const secret = audience === 'admin' ? getAdminAccessSecret() : getCandidateAccessSecret();
  const decoded = jwt.verify(token, secret, { ignoreExpiration });
  if (typeof decoded === 'string' || decoded.aud !== audience) {
    const err = new Error('Token audience mismatch.');
    err.name = 'JsonWebTokenError';
    throw err;
  }
  return decoded;
};

const verifyRefreshToken = (token: string, audience: Audience = 'candidate') => {
  const secret = audience === 'admin' ? getAdminRefreshSecret() : getCandidateRefreshSecret();
  const decoded = jwt.verify(token, secret);
  if (typeof decoded === 'string' || decoded.aud !== audience) {
    const err = new Error('Refresh token audience mismatch.');
    err.name = 'JsonWebTokenError';
    throw err;
  }
  return decoded;
};

const sendTokenResponse = (
  user: AuthResponseUser,
  statusCode: number,
  res: Response,
  tokens: TokenPair | null = null,
) => {
  const userId = user._id;
  const accessToken = tokens?.accessToken || generateAccessToken(userId, 'candidate');
  const refreshToken = tokens?.refreshToken || generateRefreshToken(userId, 'candidate');

  const userResponse = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    totalSessions: user.totalSessions,
    createdAt: user.createdAt,
  };

  setAuthCookies(res, { accessToken, refreshToken });

  res.status(statusCode).json({
    success: true,
    user: userResponse,
  });
};

const getCookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: getAuthCookieSameSite(),
  path: '/',
  maxAge,
});

const setAuthCookies = (res: Response, tokens: TokenPair) => {
  res.cookie('candidate_access_token', tokens.accessToken, getCookieOptions(15 * 60 * 1000));
  res.cookie('candidate_refresh_token', tokens.refreshToken, getCookieOptions(30 * 24 * 60 * 60 * 1000));
  res.cookie('candidate_csrf_token', crypto.randomBytes(32).toString('hex'), {
    ...getCookieOptions(30 * 24 * 60 * 60 * 1000),
    httpOnly: false,
  });
};

const clearAuthCookies = (res: Response) => {
  const cookieOptions = {
    path: '/',
    sameSite: getAuthCookieSameSite(),
    secure: process.env.NODE_ENV === 'production',
  };
  if (typeof res.clearCookie === 'function') {
    res.clearCookie('candidate_access_token', cookieOptions);
    res.clearCookie('candidate_refresh_token', cookieOptions);
    res.clearCookie('candidate_csrf_token', cookieOptions);
  }
};

const setAdminAuthCookies = (res: Response, tokens: TokenPair) => {
  res.cookie('admin_access_token', tokens.accessToken, getCookieOptions(8 * 60 * 60 * 1000));
  res.cookie('admin_refresh_token', tokens.refreshToken, getCookieOptions(7 * 24 * 60 * 60 * 1000));
  res.cookie('admin_csrf_token', crypto.randomBytes(32).toString('hex'), {
    ...getCookieOptions(7 * 24 * 60 * 60 * 1000),
    httpOnly: false,
  });
};

const clearAdminAuthCookies = (res: Response) => {
  const cookieOptions = {
    path: '/',
    sameSite: getAuthCookieSameSite(),
    secure: process.env.NODE_ENV === 'production',
  };
  if (typeof res.clearCookie === 'function') {
    res.clearCookie('admin_access_token', cookieOptions);
    res.clearCookie('admin_refresh_token', cookieOptions);
    res.clearCookie('admin_csrf_token', cookieOptions);
  }
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  sendTokenResponse,
  setAuthCookies,
  clearAuthCookies,
  setAdminAuthCookies,
  clearAdminAuthCookies,
  validateJwtConfiguration,
  getCandidateAccessSecret,
  getCandidateRefreshSecret,
  getAdminAccessSecret,
  getAdminRefreshSecret,
};
