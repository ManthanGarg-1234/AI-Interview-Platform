import type { Types } from 'mongoose';

const User = require('../models/User.model');
const Interview = require('../models/Interview.model');
const Session = require('../models/Session.model');
const Resume = require('../models/Resume.model');
const { registerJobHandler } = require('./jobQueue.service');
const { evaluatePendingAnswers } = require('./sessionEvaluationQueue');
const { sendNotification } = require('./notification.service');
const { recordAuditEvent } = require('./audit.service');
const NotificationController = require('../controllers/notification.controller');

type NotificationDispatchPayload = {
  userId?: string | Types.ObjectId;
  type?:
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
  category?: 'interview' | 'resume' | 'application' | 'learning' | 'account' | 'system' | null;
  title?: string;
  message?: string;
  link?: string;
  dedupeKey?: string | null;
  sendEmailNotification?: boolean;
};

let registered = false;

const registerAllJobHandlers = () => {
  if (registered) return;
  registered = true;

  registerJobHandler('session_evaluation', async (payload: Record<string, unknown> = {}) => {
    if (typeof payload.sessionId !== 'string') {
      throw new Error('session_evaluation job requires payload.sessionId.');
    }
    await evaluatePendingAnswers(payload.sessionId);
  });

  registerJobHandler('user_data_export', async (payload: Record<string, unknown> = {}) => {
    const userId = payload.userId;
    const requestedByAdminId = typeof payload.requestedByAdminId === 'string' ? payload.requestedByAdminId : null;
    const requestedByRole = typeof payload.requestedByRole === 'string' ? payload.requestedByRole : 'admin';
    if (typeof userId !== 'string') {
      throw new Error('user_data_export job requires payload.userId.');
    }
    const [user, interviewCount, sessionCount, resumeCount] = await Promise.all([
      User.findById(userId).select('email name').lean(),
      Interview.countDocuments({ userId }),
      Session.countDocuments({ userId }),
      Resume.countDocuments({ userId }),
    ]);
    if (!user) {
      throw new Error(`User ${userId} not found for data export.`);
    }
    await recordAuditEvent({
      category: 'admin',
      action: 'ADMIN_USER_DATA_EXPORT_JOB_COMPLETED',
      status: 'info',
      outcome: 'success',
      actorId: requestedByAdminId,
      actorRole: requestedByRole,
      targetType: 'User',
      targetId: userId,
      details: `Async data export prepared for ${user.email} (${interviewCount} interviews, ${sessionCount} sessions, ${resumeCount} resumes)`,
    });
  });

  registerJobHandler('notification_dispatch', async (payload: Record<string, unknown> = {}) => {
    await sendNotification(payload as NotificationDispatchPayload);
  });
  registerJobHandler('application_reminder_sync', async (_payload: Record<string, unknown> = {}) => {
    if (typeof NotificationController.syncAllApplicationNotifications === 'function') {
      await NotificationController.syncAllApplicationNotifications();
    }
  });
};

module.exports = { registerAllJobHandlers };
