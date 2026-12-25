import type { Types } from 'mongoose';

const crypto = require('crypto');
const Notification = require('../models/Notification.model');
const User = require('../models/User.model');
const logger = require('../config/logger');
const { isDBReady } = require('../config/db');
const { enqueueJob } = require('./jobQueue.service');
const { sendEmail, renderEmailTemplate } = require('./email.service');

type NotificationType =
  | 'follow_up_reminder'
  | 'upcoming_interview'
  | 'deadline_alert'
  | 'preparation_reminder'
  | 'interview_created'
  | 'evaluation_completed'
  | 'resume_parsed'
  | 'application_updated'
  | 'readiness_milestone'
  | 'security_alert'
  | 'system';
type NotificationCategory = 'interview' | 'resume' | 'application' | 'learning' | 'account' | 'system';
type PreferenceKey =
  | 'emailEnabled'
  | 'interviewReminders'
  | 'applicationReminders'
  | 'learningReminders'
  | 'resumeUpdates'
  | 'securityAlerts';
type UserId = string | Types.ObjectId;
type NotificationPayload = {
  userId?: UserId;
  type?: NotificationType;
  category?: NotificationCategory | null;
  title?: string;
  message?: string;
  link?: string;
  dedupeKey?: string | null;
  sendEmailNotification?: boolean;
};
type NotificationPreferences = Partial<Record<PreferenceKey, boolean>>;
type NotificationUser = {
  email: string;
  notificationPreferences?: NotificationPreferences;
};
type NotificationRecord = {
  emailStatus: 'not_requested' | 'pending' | 'sent' | 'failed' | 'skipped';
  deliveryStatus: 'pending' | 'sent' | 'partial' | 'failed' | 'skipped';
  attempts: number;
  lastError: string;
  deliveredAt: Date | null;
  save: () => Promise<unknown>;
};
type EmailContent = { to: string; subject: string; text: string; html: string };
type EmailDelivery = { delivered: boolean; status: string; reason?: string };
type EmailTransport = (content: EmailContent) => EmailDelivery | Promise<EmailDelivery>;
type SendNotificationOptions = { emailTransport?: EmailTransport | null };

const PREFERENCE_MAP: Partial<Record<NotificationType, Exclude<PreferenceKey, 'emailEnabled'>>> = {
  interview_created: 'interviewReminders',
  upcoming_interview: 'interviewReminders',
  evaluation_completed: 'interviewReminders',
  follow_up_reminder: 'applicationReminders',
  preparation_reminder: 'learningReminders',
  deadline_alert: 'applicationReminders',
  application_updated: 'applicationReminders',
  readiness_milestone: 'learningReminders',
  resume_parsed: 'resumeUpdates',
  security_alert: 'securityAlerts',
};

const CATEGORY_MAP: Record<NotificationType, NotificationCategory> = {
  interview_created: 'interview',
  upcoming_interview: 'interview',
  evaluation_completed: 'interview',
  follow_up_reminder: 'application',
  preparation_reminder: 'learning',
  deadline_alert: 'application',
  application_updated: 'application',
  readiness_milestone: 'learning',
  resume_parsed: 'resume',
  security_alert: 'account',
  system: 'system',
};

const sanitizeErrorReason = (err: unknown): string =>
  String(err && typeof err === 'object' && 'message' in err ? err.message || 'Delivery failed' : 'Delivery failed')
    .replace(/(password|secret|token|key)=[^\s&]+/gi, '$1=[REDACTED]')
    .slice(0, 300);

const isPermanentEmailError = (error: unknown): boolean =>
  Boolean(error && typeof error === 'object' && 'permanent' in error && error.permanent === true);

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
  }: NotificationPayload,
  { emailTransport = null }: SendNotificationOptions = {},
) => {
  if (!userId || !title || !message) return null;

  const user = await User.findById(userId).select('email notificationPreferences').lean() as NotificationUser | null;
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
  ) as NotificationRecord;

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
  } catch (err: unknown) {
    const sanitized = sanitizeErrorReason(err);
    notification.emailStatus = 'failed';
    notification.deliveryStatus = 'partial';
    notification.attempts = (notification.attempts || 0) + 1;
    notification.lastError = sanitized;
    await notification.save();

    // Permanent failures (invalid email / 5xx SMTP rejection) should not retry infinitely
    if (isPermanentEmailError(err)) {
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
const enqueueNotification = async (payload: NotificationPayload) => {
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
    } catch (err: unknown) {
      logger.warn(`[Notification] Failed to enqueue notification job: ${sanitizeErrorReason(err)}`);
    }
  }

  return sendNotification(enrichedPayload).catch((err: unknown) => {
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
