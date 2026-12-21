import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const crypto = require('crypto');
const axios = require('axios');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { sendTokenResponse, setAuthCookies, clearAuthCookies } = require('../utils/jwt.utils');
const { issueSessionTokens, rotateRefreshToken, revokeRefreshToken } = require('../services/tokenSession.service');
const { recordAuditEvent } = require('../services/audit.service');

const getGoogleRedirectUri = () => process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback';
const ACCOUNT_DELETION_RECOVERY_MS = 30 * 24 * 60 * 60 * 1000;

const getCookie = (req: ExpressRequest, name: string) => {
  const match = String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

exports.googleAuth = (req: ExpressRequest, res: ExpressResponse) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(503).json({ success: false, message: 'Google sign-in is not configured.' });
  }

  const state = crypto.randomBytes(24).toString('hex');
  const isProd = process.env.NODE_ENV === 'production';
  res.setHeader(
    'Set-Cookie',
    `google_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600${isProd ? '; Secure' : ''}`,
  );

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: getGoogleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};

exports.googleCallback = async (req: ExpressRequest, res: ExpressResponse) => {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const cookies = Object.fromEntries(
    (req.headers.cookie || '')
      .split(';')
      .filter(Boolean)
      .map((part) => {
        const [key, ...value] = part.trim().split('=');
        return [key, value.join('=')];
      }),
  );

  if (req.query.error || !req.query.code || !req.query.state || req.query.state !== cookies.google_oauth_state) {
    return res.redirect(`${clientUrl}/register?googleError=cancelled`);
  }

  try {
    const tokenResponse = await axios.post(
      'https://oauth2.googleapis.com/token',
      new URLSearchParams({
        code: String(req.query.code),
        client_id: String(process.env.GOOGLE_CLIENT_ID),
        client_secret: String(process.env.GOOGLE_CLIENT_SECRET),
        redirect_uri: getGoogleRedirectUri(),
        grant_type: 'authorization_code',
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 },
    );

    const profileResponse = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenResponse.data.access_token}` },
      timeout: 10000,
    });
    const profile = profileResponse.data;

    if (!profile.email || profile.email_verified === false) {
      return res.redirect(`${clientUrl}/register?googleError=unverified`);
    }

    const emailNormalized = String(profile.email).toLowerCase().trim();
    let user = await User.findOne({ email: emailNormalized });
    if (!user) {
      user = await User.create({
        name: String(profile.name || emailNormalized.split('@')[0]).slice(0, 50),
        email: emailNormalized,
        password: crypto.randomBytes(32).toString('hex'),
        avatar: profile.picture || null,
        role: 'candidate',
      });
    }

    if (user.deletedAt || user.isBanned || user.role !== 'candidate') {
      return res.redirect(`${clientUrl}/register?googleError=inactive`);
    }
    if (user.accountDeletionRequestedAt) {
      if (Date.now() - new Date(user.accountDeletionRequestedAt).getTime() >= ACCOUNT_DELETION_RECOVERY_MS) {
        return res.redirect(`${clientUrl}/register?googleError=inactive`);
      }
      user.accountDeletionRequestedAt = null;
      user.isActive = true;
    }
    if (!user.isActive) return res.redirect(`${clientUrl}/register?googleError=inactive`);

    user.lastLogin = new Date();
    const tokens = await issueSessionTokens(user, 'candidate');
    setAuthCookies(res, tokens);
    return res.redirect(`${clientUrl}/auth/callback`);
  } catch (error) {
    logger.warn(`Google OAuth callback failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return res.redirect(`${clientUrl}/register?googleError=failed`);
  }
};

// ─── POST /api/auth/register ───────────────────────────────────────
exports.register = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  // Public registration always creates a candidate account.
  // Admin accounts must be provisioned via seed scripts or an existing super_admin.
  const user = await User.create({ name, email, password, role: 'candidate' });
  const tokens = await issueSessionTokens(user, 'candidate');
  sendTokenResponse(user, 201, res, tokens);
};

// ─── POST /api/auth/login ─────────────────────────────────────────
exports.login = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password +refreshTokens');
  if (!user || !(await user.comparePassword(password))) {
    await recordAuditEvent({
      category: 'auth',
      action: 'CANDIDATE_LOGIN_FAILED',
      status: 'failed',
      outcome: 'failed',
      details: `Failed login attempt for ${email}`,
      req,
    });
    return next(new AppError('Invalid email or password.', 401));
  }

  if (user.deletedAt) {
    return next(new AppError('This account has been deleted.', 403));
  }

  if (user.accountDeletionRequestedAt) {
    if (Date.now() - new Date(user.accountDeletionRequestedAt).getTime() >= ACCOUNT_DELETION_RECOVERY_MS) {
      return next(new AppError('The 30-day account recovery period has expired.', 403));
    }
    user.accountDeletionRequestedAt = null;
    user.isActive = true;
  } else if (!user.isActive) {
    return next(new AppError('Your account has been deactivated.', 403));
  }

  if (user.isBanned) {
    return next(new AppError('Your account has been banned due to violation of terms.', 403));
  }

  if (user.role !== 'candidate') {
    return next(new AppError('This account belongs to the admin portal. Please use admin login.', 403));
  }

  user.lastLogin = new Date();
  const tokens = await issueSessionTokens(user, 'candidate');

  sendTokenResponse(user, 200, res, tokens);
};

// ─── POST /api/auth/refresh ────────────────────────────────────────
exports.refreshToken = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const refreshToken = req.body?.refreshToken || getCookie(req, 'candidate_refresh_token');

  try {
    const { accessToken, refreshToken: nextRefreshToken } = await rotateRefreshToken(refreshToken, 'candidate', req);
    setAuthCookies(res, { accessToken, refreshToken: nextRefreshToken });
    res.status(200).json({ success: true, accessToken, refreshToken: nextRefreshToken });
  } catch (err) {
    return next(err);
  }
};

// ─── GET /api/auth/me ─────────────────────────────────────────────
exports.getMe = async (req: ExpressRequest, res: ExpressResponse) => {
  const user = await User.findById(req.user._id);
  res.status(200).json({ success: true, user });
};

// ─── POST /api/auth/logout ────────────────────────────────────────
exports.logout = async (req: ExpressRequest, res: ExpressResponse) => {
  const refreshToken = req.body?.refreshToken || getCookie(req, 'candidate_refresh_token');
  await revokeRefreshToken(req.user?._id, refreshToken, 'candidate', { revokeFamily: true });
  clearAuthCookies(res);
  res.status(200).json({ success: true, message: 'Logged out successfully.' });
};
