const crypto = require('crypto');
const Notification = require('../models/Notification.model');
const User = require('../models/User.model');
const logger = require('../config/logger');
const { isDBReady } = require('../config/db');
const { enqueueJob } = require('./jobQueue.service');
const { sendEmail, renderEmailTemplate } = require('./email.service');

const PREFERENCE_MAP = {
  interview_created: 'interviewReminders',
  upcoming_interview: 'interviewReminders',
  evaluation_completed: 'interviewReminders',
  follow_up_reminder: 'applicationReminders',
  deadline_alert: 'applicationReminders',
  application_updated: 'applicationReminders',
  readiness_milestone: 'learningReminders',
  resume_parsed: 'resumeUpdates',
  security_alert: 'securityAlerts',
};

const CATEGORY_MAP = {
  interview_created: 'interview',
  upcoming_interview: 'interview',
  evaluation_completed: 'interview',
  follow_up_reminder: 'application',
  deadline_alert: 'application',
  application_updated: 'application',
  readiness_milestone: 'learning',
  resume_parsed: 'resume',
  security_alert: 'account',
  system: 'system',
};

const sanitizeErrorReason = (err) =>
  String(err?.message || 'Delivery failed')
    .replace(/(password|secret|token|key)=[^\s&]+/gi, '$1=[REDACTED]')
    .slice(0, 300);

/**
 * Dispatch an in-app (and optionally email) notification while enforcing
 * candidate preferences, deduplication, and delivery tracking.
 */
const sendNotification = async (
  {
    userId,
    type = 'system',
    category = null,
    title,
    message,
    link = '/dashboard',
    dedupeKey = null,
    sendEmailNotification = false,
  },
  { emailTransport = null } = {},
) => {
  if (!userId || !title || !message) return null;

  const user = await User.findById(userId).select('email notificationPreferences').lean();
  if (!user) return null;

  const prefs = user.notificationPreferences || {};
  const prefKey = PREFERENCE_MAP[type];
  if (prefKey && prefs[prefKey] === false) {
    return { skipped: true, reason: `Preference ${prefKey} disabled` };
  }

  const resolvedCategory = category || CATEGORY_MAP[type] || 'system';
  const resolvedDedupeKey =
    dedupeKey ||
    `${type}:${crypto.createHash('sha1').update(`${userId}:${type}:${title}:${message}`).digest('hex').slice(0, 16)}`;

  const shouldAttemptEmail = Boolean(sendEmailNotification && prefs.emailEnabled !== false);
  const channel = shouldAttemptEmail ? 'both' : 'in_app';

  const notification = await Notification.findOneAndUpdate(
    { userId, dedupeKey: resolvedDedupeKey },
    {
      $setOnInsert: {
        userId,
        type,
        category: resolvedCategory,
        channel,
        deliveryStatus: shouldAttemptEmail ? 'pending' : 'sent',
        emailStatus: shouldAttemptEmail ? 'pending' : 'not_requested',
        attempts: 1,
        deliveredAt: shouldAttemptEmail ? null : new Date(),
        dedupeKey: resolvedDedupeKey,
        title: String(title).slice(0, 160),
        message: String(message).slice(0, 500),
        link: String(link || '/dashboard').slice(0, 200),
      },
    },
    { upsert: true, returnDocument: 'after' },
  );

  if (!shouldAttemptEmail) {
    return notification;
  }

  // Avoid re-sending email if a previous attempt already succeeded for this dedupeKey
  if (notification.emailStatus === 'sent') {
    return notification;
  }

  try {
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const actionUrl = link && link.startsWith('/') ? `${clientUrl}${link}` : '';
    const { text, html } = renderEmailTemplate({
      title,
      message,
      actionUrl,
      category: resolvedCategory,
    });

    const emailResult = await sendEmail(
      { to: user.email, subject: title, text, html },
      emailTransport,
    );

    if (emailResult?.status === 'skipped') {
      notification.emailStatus = 'skipped';
      notification.deliveryStatus = 'sent';
      notification.deliveredAt = new Date();
      notification.lastError = '';
    } else {
      notification.emailStatus = 'sent';
      notification.deliveryStatus = 'sent';
      notification.deliveredAt = new Date();
      notification.lastError = '';
    }
    await notification.save();
    return notification;
  } catch (err) {
    const sanitized = sanitizeErrorReason(err);
    notification.emailStatus = 'failed';
    notification.deliveryStatus = 'partial';
    notification.attempts = (notification.attempts || 0) + 1;
    notification.lastError = sanitized;
    await notification.save();

    // Permanent failures (invalid email / 5xx SMTP rejection) should not retry infinitely
    if (err.permanent) {
      logger.warn(`[Notification] Permanent email failure for user=${userId}: ${sanitized}`);
      return notification;
    }

    throw err;
  }
};

/**
 * Enqueue notification delivery asynchronously via BackgroundJob when DB is ready,
 * with deterministic idempotencyKey. Falls back safely if DB is disconnected.
 */
const enqueueNotification = async (payload) => {
  if (!payload?.userId || !payload?.title || !payload?.message) return null;

  const dedupeKey =
    payload.dedupeKey ||
    `${payload.type || 'system'}:${crypto
      .createHash('sha1')
      .update(`${payload.userId}:${payload.type}:${payload.title}:${payload.message}`)
      .digest('hex')
      .slice(0, 16)}`;

  const enrichedPayload = { ...payload, dedupeKey };

  if (isDBReady()) {
    try {
      return await enqueueJob({
        type: 'notification_dispatch',
        payload: enrichedPayload,
        idempotencyKey: `notif:${payload.userId}:${dedupeKey}`,
        maxAttempts: 3,
      });
    } catch (err) {
      logger.warn(`[Notification] Failed to enqueue notification job: ${err.message}`);
    }
  }

  return sendNotification(enrichedPayload).catch((err) => {
    logger.warn(`[Notification] Direct dispatch failed: ${sanitizeErrorReason(err)}`);
    return null;
  });
};

module.exports = {
  sendNotification,
  enqueueNotification,
  PREFERENCE_MAP,
  CATEGORY_MAP,
  sanitizeErrorReason,
};
