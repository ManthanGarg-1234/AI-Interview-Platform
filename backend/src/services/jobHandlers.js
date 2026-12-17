const User = require('../models/User.model');
const Interview = require('../models/Interview.model');
const Session = require('../models/Session.model');
const Resume = require('../models/Resume.model');
const { registerJobHandler } = require('./jobQueue.service');
const { evaluatePendingAnswers } = require('./sessionEvaluationQueue');
const { sendNotification } = require('./notification.service');
const { recordAuditEvent } = require('./audit.service');

let registered = false;

const registerAllJobHandlers = () => {
  if (registered) return;
  registered = true;

  registerJobHandler('session_evaluation', async (payload = {}) => {
    if (!payload.sessionId) {
      throw new Error('session_evaluation job requires payload.sessionId.');
    }
    await evaluatePendingAnswers(payload.sessionId);
  });

  registerJobHandler('user_data_export', async (payload = {}) => {
    const { userId, requestedByAdminId = null, requestedByRole = 'admin' } = payload;
    if (!userId) {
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

  registerJobHandler('notification_dispatch', async (payload = {}) => {
    await sendNotification(payload);
  });
};

module.exports = { registerAllJobHandlers };
