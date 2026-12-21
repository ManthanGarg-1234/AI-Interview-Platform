import type { NextFunction, Request, Response } from 'express';

const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/jwt.utils');

// ─── Protect Route (verify access token) ──────────────────────────
exports.protect = async (req: Request, res: Response, next: NextFunction) => {
  let token;

  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    const cookie = String(req.headers.cookie || '')
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('candidate_access_token='));
    if (cookie) token = decodeURIComponent(cookie.slice('candidate_access_token='.length));
  }

  if (!token) {
    return next(new AppError('You are not logged in. Please sign in to access.', 401));
  }

  try {
    const decoded = verifyAccessToken(token, 'candidate');

    const user = await User.findById(decoded.id).select('+passwordChangedAt');
    if (!user || user.deletedAt) {
      return next(new AppError('The user belonging to this token no longer exists.', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact support.', 403));
    }

    if (user.isBanned) {
      return next(new AppError('Your account has been banned due to violation of terms.', 403));
    }

    if (user.changedPasswordAfter(decoded.iat)) {
      return next(new AppError('Password recently changed. Please log in again.', 401));
    }

    req.user = user;
    next();
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token. Please log in again.', 401));
    }
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      return next(new AppError('Your token has expired. Please log in again.', 401));
    }
    return next(err);
  }
};

// ─── Restrict to Roles ─────────────────────────────────────────────
exports.restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
};
