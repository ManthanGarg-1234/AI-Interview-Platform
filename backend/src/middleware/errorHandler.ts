import type { ErrorRequestHandler } from 'express';

const logger = require('../config/logger');

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

// eslint-disable-next-line no-unused-vars
const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const record = isRecord(err) ? err : {};
  const errorName = err instanceof Error
    ? err.name
    : typeof record.name === 'string' ? record.name : 'Error';
  let statusCode = typeof record.statusCode === 'number' ? record.statusCode : 500;
  let message = typeof record.message === 'string' ? record.message : 'Internal Server Error';

  // Mongoose Duplicate Key
  if (record.code === 11000) {
    const keyValue = isRecord(record.keyValue) ? record.keyValue : {};
    const field = Object.keys(keyValue)[0] || 'Value';
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists.`;
    statusCode = 409;
  }

  // Mongoose Validation Error
  if (errorName === 'ValidationError') {
    const validationErrors = isRecord(record.errors) ? record.errors : {};
    const errors = Object.values(validationErrors).map((validationError) => {
      if (isRecord(validationError) && typeof validationError.message === 'string') {
        return validationError.message;
      }
      return '';
    }).filter(Boolean);
    message = errors.join('. ');
    statusCode = 400;
  }

  // Mongoose Cast Error
  if (errorName === 'CastError') {
    message = `Invalid ${String(record.path)}: ${String(record.value)}`;
    statusCode = 400;
  }

  // JWT Errors
  if (errorName === 'JsonWebTokenError') {
    message = 'Invalid token. Please log in again.';
    statusCode = 401;
  }

  // Do not copy user supplied answers, resume text, query strings, or provider error payloads into logs.
  logger.error(`${req.id || '-'} ${statusCode} - ${errorName} - ${req.method} ${req.path}`);
  if (process.env.NODE_ENV !== 'development' && statusCode >= 500) message = 'The request could not be completed. Please try again.';

  res.status(statusCode).json({
    success: false,
    requestId: req.id,
    message,
    ...(process.env.NODE_ENV === 'development' && err instanceof Error && { stack: err.stack }),
  });
};

module.exports = errorHandler;
