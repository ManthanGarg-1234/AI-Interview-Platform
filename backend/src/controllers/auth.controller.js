const crypto = require('crypto');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { generateAccessToken, generateRefreshToken, sendTokenResponse } = require('../utils/jwt.utils');

const getGoogleRedirectUri = () => process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback';

exports.googleAuth = (req, res) => {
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

exports.googleCallback = async (req, res) => {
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
        code: req.query.code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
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

    if (!user.isActive || user.isBanned) {
      return res.redirect(`${clientUrl}/register?googleError=inactive`);
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);
    return res.redirect(
      `${clientUrl}/auth/callback#accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}`,
    );
  } catch (error) {
    logger.warn(`Google OAuth callback failed: ${error.message}`);
    return res.redirect(`${clientUrl}/register?googleError=failed`);
  }
};

// ─── POST /api/auth/register ───────────────────────────────────────
exports.register = async (req, res, next) => {
  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  // Public registration always creates a candidate account.
  // Admin accounts must be provisioned via seed scripts or an existing super_admin.
  const user = await User.create({ name, email, password, role: 'candidate' });
  sendTokenResponse(user, 201, res);
};

// ─── POST /api/auth/login ─────────────────────────────────────────
exports.login = async (req, res, next) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError('Invalid email or password.', 401));
  }

  if (!user.isActive) {
    return next(new AppError('Your account has been deactivated.', 403));
  }

  if (user.isBanned) {
    return next(new AppError('Your account has been banned due to violation of terms.', 403));
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  sendTokenResponse(user, 200, res);
};

// ─── POST /api/auth/refresh ────────────────────────────────────────
exports.refreshToken = async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return next(new AppError('Refresh token is required.', 400));
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id).select('+passwordChangedAt');
    if (!user) return next(new AppError('User no longer exists.', 401));
    if (!user.isActive || user.isBanned) {
      return next(new AppError('Your account cannot be refreshed.', 403));
    }
    if (user.changedPasswordAfter(decoded.iat)) {
      return next(new AppError('Password recently changed. Please log in again.', 401));
    }

    const accessToken = generateAccessToken(user._id);
    res.status(200).json({ success: true, accessToken });
  } catch {
    return next(new AppError('Invalid or expired refresh token.', 401));
  }
};

// ─── GET /api/auth/me ─────────────────────────────────────────────
exports.getMe = async (req, res) => {
  const user = await User.findById(req.user._id);
  res.status(200).json({ success: true, user });
};

// ─── POST /api/auth/logout ────────────────────────────────────────
exports.logout = async (req, res) => {
  res.status(200).json({ success: true, message: 'Logged out successfully.' });
};
