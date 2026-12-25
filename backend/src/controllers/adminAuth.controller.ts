import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

/**
 * controllers/adminAuth.controller.js
 */

const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const { getRolePermissions } = require('../middleware/rbac');
const {
  verifyAccessToken,
  verifyRefreshToken,
  setAdminAuthCookies,
  clearAdminAuthCookies,
} = require('../utils/jwt.utils');
const { issueSessionTokens, rotateRefreshToken, revokeRefreshToken } = require('../services/tokenSession.service');
const { recordAuditEvent } = require('../services/audit.service');

const ADMIN_ROLES = ['admin', 'super_admin', 'support', 'content_manager'];

type AdminTokenUser = {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  avatar?: string | null;
  lastLogin?: Date | null;
  createdAt?: Date;
};
type AdminTokens = { accessToken: string; refreshToken: string };

const sendAdminTokenResponse = (user: AdminTokenUser, statusCode: number, res: ExpressResponse, tokens: AdminTokens) => {
  res.status(statusCode).json({
    success: true,
    accessToken: tokens.accessToken,
    admin: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: getRolePermissions(user.role),
      avatar: user.avatar,
      lastLogin: user.lastLogin,
      createdAt: user.createdAt,
    },
  });
};

// ─── POST /api/admin/auth/login ───────────────────────────────────
exports.adminLogin = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError('Email and password are required.', 400));
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+password +refreshTokens');

  if (!user || !(await user.comparePassword(password))) {
    await recordAuditEvent({
      category: 'auth',
      action: 'ADMIN_LOGIN_FAILED',
      status: 'failed',
      outcome: 'failed',
      details: `Failed admin login attempt for ${normalizedEmail}`,
      req,
    });
    return next(new AppError('Invalid email or password.', 401));
  }

  if (!ADMIN_ROLES.includes(user.role)) {
    await recordAuditEvent({
      category: 'security',
      action: 'ADMIN_LOGIN_NON_ADMIN_DENIED',
      status: 'warning',
      outcome: 'denied',
      actorId: user._id,
      actorRole: user.role,
      details: `Non-admin account ${normalizedEmail} attempted admin login`,
      req,
    });
    return next(new AppError('Access denied. This login is for admins only.', 403));
  }

  if (user.deletedAt || !user.isActive) {
    return next(new AppError('This admin account has been deactivated. Contact support.', 403));
  }

  if (user.isBanned) {
    return next(new AppError('This admin account has been banned.', 403));
  }

  user.lastLogin = new Date();
  const tokens = await issueSessionTokens(user, 'admin');
  setAdminAuthCookies(res, tokens);

  await recordAuditEvent({
    category: 'auth',
    action: 'ADMIN_LOGIN_SUCCESS',
    status: 'success',
    outcome: 'success',
    actorId: user._id,
    actorRole: user.role,
    targetType: 'User',
    targetId: user._id,
    details: `Admin ${user.email} (${user.role}) signed in`,
    req,
  });

  sendAdminTokenResponse(user, 200, res, tokens);
};

// ─── POST /api/admin/auth/logout ─────────────────────────────────
// Accepts an admin access token (including expired) or an admin refresh token.
// Rejects candidate tokens and records ADMIN_LOGOUT + revokes token family.
exports.adminLogout = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const authHeader = req.headers?.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const cookieRefreshToken = String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('admin_refresh_token='));
  const parsedCookieRefresh = cookieRefreshToken
    ? decodeURIComponent(cookieRefreshToken.slice('admin_refresh_token='.length))
    : null;
  const bodyRefreshToken = req.body?.refreshToken || parsedCookieRefresh || null;

  if (!bearerToken && !bodyRefreshToken) {
    return next(new AppError('Admin authentication is required to log out.', 401));
  }

  let adminId = null;

  if (bearerToken) {
    try {
      const decoded = verifyAccessToken(bearerToken, 'admin', { ignoreExpiration: true });
      adminId = decoded.id;
    } catch {
      return next(new AppError('Invalid admin access token.', 401));
    }
  }

  if (bodyRefreshToken) {
    try {
      const decodedRefresh = verifyRefreshToken(bodyRefreshToken, 'admin');
      if (adminId && String(decodedRefresh.id) !== String(adminId)) {
        return next(new AppError('Token mismatch during admin logout.', 401));
      }
      adminId = adminId || decodedRefresh.id;
    } catch {
      if (!adminId) {
        return next(new AppError('Invalid or expired admin refresh token.', 401));
      }
    }
  }

  const adminUser = await User.findById(adminId);
  if (!adminUser || !ADMIN_ROLES.includes(adminUser.role)) {
    return next(new AppError('Access denied. Admin privileges required.', 403));
  }

  await revokeRefreshToken(adminUser._id, bodyRefreshToken, 'admin', { revokeFamily: true });
  clearAdminAuthCookies(res);

  await recordAuditEvent({
    category: 'auth',
    action: 'ADMIN_LOGOUT',
    status: 'info',
    outcome: 'success',
    actorId: adminUser._id,
    actorRole: adminUser.role,
    targetType: 'User',
    targetId: adminUser._id,
    details: `Admin ${adminUser.email} signed out and session family was revoked`,
    req,
  });

  res.status(200).json({ success: true, message: 'Admin logged out successfully.' });
};

// ─── POST /api/admin/auth/refresh ────────────────────────────────
exports.adminRefreshToken = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const cookieRefreshToken = String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('admin_refresh_token='));
  const refreshToken = req.body?.refreshToken || (cookieRefreshToken
    ? decodeURIComponent(cookieRefreshToken.slice('admin_refresh_token='.length))
    : null);

  try {
    const { user, accessToken, refreshToken: nextRefreshToken } = await rotateRefreshToken(refreshToken, 'admin', req);
    if (!ADMIN_ROLES.includes(user.role)) {
      return next(new AppError('Access denied. Admin privileges required.', 403));
    }
    setAdminAuthCookies(res, { accessToken, refreshToken: nextRefreshToken });
    res.status(200).json({ success: true, accessToken });
  } catch (err) {
    return next(err);
  }
};

// ─── GET /api/admin/auth/me ───────────────────────────────────────
exports.getAdminMe = async (req: ExpressRequest, res: ExpressResponse) => {
  const user = await User.findById(req.admin._id);
  res.status(200).json({
    success: true,
    admin: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: getRolePermissions(user.role),
      avatar: user.avatar,
      lastLogin: user.lastLogin,
      createdAt: user.createdAt,
    },
  });
};
