import type { Request as ExpressRequest } from 'express';
import multer from 'multer';

const path = require('path');
const AppError = require('../utils/AppError');

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);

const fileFilter = (_req: ExpressRequest, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const ext = path.extname(String(file.originalname || '')).toLowerCase();
  if (ALLOWED_MIMES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new AppError('Only PDF and Word (.pdf, .doc, .docx) documents are allowed.', 400), false);
  }
};

const upload = multer({
  // Keep bounded upload in memory so text extraction and magic-byte validation
  // can inspect the exact uploaded bytes before external storage.
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

module.exports = upload;
module.exports.ALLOWED_MIMES = ALLOWED_MIMES;
module.exports.ALLOWED_EXTENSIONS = ALLOWED_EXTENSIONS;
