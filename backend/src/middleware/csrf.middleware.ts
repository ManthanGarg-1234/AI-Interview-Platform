import type { NextFunction, Request, Response } from 'express';

const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const getCookie = (req: Request, name: string): string | null => {
  const match = String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

const getAllowedOrigins = (): string[] =>
  (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

exports.validateOrigin = (req: Request, _res: Response, next: NextFunction) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();

  const normalized = String(origin).replace(/\/$/, '');
  if (!getAllowedOrigins().includes(normalized)) {
    return next(new AppError('Request origin is not allowed.', 403));
  }
  next();
};

exports.requireCsrf = (req: Request, _res: Response, next: NextFunction) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const candidateCookie = getCookie(req, 'candidate_access_token');
  const adminCookie = getCookie(req, 'admin_access_token');
  if (!candidateCookie && !adminCookie) return next();

  if (req.headers.authorization?.startsWith('Bearer ')) return next();

  const csrfCookie = candidateCookie
    ? getCookie(req, 'candidate_csrf_token')
    : getCookie(req, 'admin_csrf_token');
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || typeof csrfHeader !== 'string' || csrfHeader !== csrfCookie) {
    return next(new AppError('CSRF validation failed.', 403));
  }
  next();
};
