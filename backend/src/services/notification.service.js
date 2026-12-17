const Notification = require('../models/Notification.model');
const User = require('../models/User.model');
const logger = require('../config/logger');

const PREFERENCE_MAP = {
  interview_reminder: 'interviewReminders',
  application_reminder: 'applicationReminders',
  learning_reminder: 'learningReminders',
};

/**
 * Dispatch an in-app notification while respecting candidate notification preferences.
 */
const sendNotification = async ({
  userId,
  type = 'system',
  title,
  message,
  link = '',
  metadata = {},
}) => {
  if (!userId || !title || !message) return null;

  const user = await User.findById(userId).select('notificationPreferences').lean();
  const prefs = user?.notificationPreferences || {};
  const prefKey = PREFERENCE_MAP[type];
  if (prefKey && prefs[prefKey] === false) {
    return null;
  }

  try {
    return await Notification.create({
      userId,
      type,
      title: String(title).slice(0, 140),
      message: String(message).slice(0, 500),
      link,
      metadata,
    });
  } catch (err) {
    logger.warn(`[Notification] Failed to create notification for user=${userId}: ${err.message}`);
    return null;
  }
};

module.exports = { sendNotification };
