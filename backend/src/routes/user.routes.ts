import type { Request as ExpressRequest } from 'express';
import multer from 'multer';

const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth.middleware');
const AppError = require('../utils/AppError');
const { rateLimit } = require('express-rate-limit');
const {
  getProfile,
  updateProfile,
  changePassword,
  getDashboard,
  uploadAvatar,
  removeAvatar,
  analyzeProfile,
  updateLanguagePreferences,
  getNotificationPreferences,
  updateNotificationPreferences,
  getPreparationPlan,
  updatePreparationPlan,
  exportMyData,
  requestAccountDeletion,
  getTimezone,
  updateTimezone,
} = require('../controllers/user.controller');

const avatarUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 }, fileFilter: (req: ExpressRequest, file, cb) => {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
  else cb(new AppError('Only JPEG, PNG, or WebP images are allowed.', 400));
} });
const analysisLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Profile analysis limit reached. Try again later.' } });

router.use(protect, restrictTo('candidate')); // all user routes are candidate-only

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/account/export', exportMyData);
router.delete('/account', requestAccountDeletion);
router.post('/profile/avatar', avatarUpload.single('avatar'), uploadAvatar);
router.delete('/profile/avatar', removeAvatar);
router.post('/profile/analyze', analysisLimit, analyzeProfile);
router.put('/change-password', changePassword);
router.get('/dashboard', getDashboard);
router.patch('/preferences/language', updateLanguagePreferences);
router.get('/preferences/notifications', getNotificationPreferences);
router.patch('/preferences/notifications', updateNotificationPreferences);
router.get('/preferences/timezone', getTimezone);
router.patch('/preferences/timezone', updateTimezone);
router.get('/preparation-plan', getPreparationPlan);
router.patch('/preparation-plan/:planId', updatePreparationPlan);

module.exports = router;
