import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Model, Types, QueryFilter } from 'mongoose';

type AdminRecord = { _id: Types.ObjectId; [key: string]: unknown };
type AdminSessionRecord = {
  _id: Types.ObjectId;
  answers: { evaluationStatus: string; skipped: boolean; answerText?: string }[];
  evaluationStatus: string;
};
type AdminAuditRecord = AdminRecord & { category: string; status: string };
type AdminBackgroundJobRecord = AdminRecord & { status: string };

const mongoose = require('mongoose');
const User: Model<AdminRecord> = require('../models/User.model');
const Session: Model<AdminSessionRecord> = require('../models/Session.model');
const Resume: Model<AdminRecord> = require('../models/Resume.model');
const SupportCase: Model<AdminRecord> = require('../models/SupportCase.model');
const Transaction: Model<AdminRecord> = require('../models/Transaction.model');
const AuditLog: Model<AdminAuditRecord> = require('../models/AuditLog.model');
const BackgroundJob: Model<AdminBackgroundJobRecord> = require('../models/BackgroundJob.model');
const AiUsage = require('../models/AiUsage.model');
const Notification: Model<AdminRecord> = require('../models/Notification.model');
const TechnicalAssessment = require('../models/TechnicalAssessment.model');
const JobApplication = require('../models/JobApplication.model');
const AppError = require('../utils/AppError');
const { isEmailConfigured } = require('../services/email.service');
const { isDBReady } = require('../config/db');
const { isReady: isRedisReady, isRedisEnabled } = require('../config/redis');
const { getAiMetrics } = require('../services/aiClient');
const { getSocketMetrics } = require('../socket');
const { getRequestMetrics } = require('../services/observability.service');
const { enqueueSessionEvaluation } = require('../services/sessionEvaluationQueue');
const { recordAuditEvent } = require('../services/audit.service');
const { hasPermission } = require('../middleware/rbac');

const escapeRegex = (value: string) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ─── GET /api/admin/ai-ops ────────────────────────────────────────
exports.getAiOperations = async (req: ExpressRequest, res: ExpressResponse) => {
  const aiMetrics = getAiMetrics();
  const days = Number(req.query.days) && [7,30,90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const usageRows = typeof AiUsage.find === 'function'
    ? await AiUsage.find({ date: { $gte: startDate } }).sort({ date: 1 }).lean()
    : [];
  const dateAnalytics: Record<string, { requests: number; failures: number; inputTokens: number; outputTokens: number; estimatedCostUsd: number; latencyMs: number }> = {};
  const featureAnalytics: Record<string, { requests: number; failures: number; inputTokens: number; outputTokens: number; estimatedCostUsd: number; latencyMs: number }> = {};
  for (const row of usageRows) {
    const dateBucket = dateAnalytics[row.date] ||= { requests: 0, failures: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0, latencyMs: 0 };
    const featureBucket = featureAnalytics[row.feature] ||= { requests: 0, failures: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0, latencyMs: 0 };
    for (const bucket of [dateBucket, featureBucket]) {
      bucket.requests += row.requests || 0;
      bucket.failures += row.failures || 0;
      bucket.inputTokens += row.inputTokens || 0;
      bucket.outputTokens += row.outputTokens || 0;
      bucket.estimatedCostUsd += row.estimatedCostUsd || 0;
      bucket.latencyMs += row.latencyMs || 0;
    }
  }
  const [failedSessions, failedResumes, recentAiFailures] = await Promise.all([
    Session.find({ evaluationStatus: { $in: ['failed', 'partial'] } })
      .sort('-updatedAt')
      .limit(15)
      .populate({ path: 'userId', select: 'name email' })
      .populate({ path: 'interviewId', select: 'jobTitle' })
      .select('userId interviewId evaluationStatus overallScore updatedAt')
      .lean(),
    Resume.find({ parseStatus: 'failed' })
      .sort('-updatedAt')
      .limit(15)
      .populate({ path: 'userId', select: 'name email' })
      .select('userId originalName parseError mimeType updatedAt')
      .lean(),
    AuditLog.find({ category: 'ai', status: 'failed' })
      .sort('-createdAt')
      .limit(15)
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      metrics: aiMetrics,
      provider: 'groq',
      dateAnalytics,
      featureAnalytics,
      failedSessions,
      failedResumes,
      recentAiFailures,
    },
  });
};

// ─── POST /api/admin/sessions/:id/retry-evaluation ────────────────
exports.adminRetrySessionEvaluation = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid session ID.', 400));
  }

  const session = await Session.findById(req.params.id);
  if (!session) return next(new AppError('Session not found.', 404));

  let resetCount = 0;
  for (const answer of session.answers || []) {
    if (answer.evaluationStatus === 'failed' && !answer.skipped && answer.answerText?.trim()) {
      answer.evaluationStatus = 'pending';
      resetCount += 1;
    }
  }

  if (resetCount === 0) {
    return next(new AppError('No failed answers found to retry in this session.', 400));
  }

  session.evaluationStatus = 'pending';
  await session.save();
  enqueueSessionEvaluation(session._id);

  await recordAuditEvent({
    category: 'ai',
    action: 'ADMIN_RETRY_SESSION_EVALUATION',
    status: 'info',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'Session',
    targetId: session._id,
    details: `Admin re-queued ${resetCount} failed answer evaluation(s) for session ${session._id}`,
    req,
  });

  res.status(202).json({
    success: true,
    message: `Re-queued ${resetCount} failed evaluation(s).`,
    sessionId: session._id,
  });
};

// ─── GET /api/admin/health ────────────────────────────────────────
exports.getPlatformHealth = async (req: ExpressRequest, res: ExpressResponse) => {
  const [pendingEvaluations, failedEvaluations, openSupportCases, queuedJobs, runningJobs, failedJobs] = await Promise.all([
    Session.countDocuments({ evaluationStatus: 'pending' }),
    Session.countDocuments({ evaluationStatus: { $in: ['failed', 'partial'] } }),
    SupportCase.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
    BackgroundJob.countDocuments({ status: 'queued' }),
    BackgroundJob.countDocuments({ status: 'running' }),
    BackgroundJob.countDocuments({ status: { $in: ['failed', 'dead_letter'] } }),
  ]);

  res.status(200).json({
    success: true,
    health: {
      database: isDBReady() ? 'connected' : 'disconnected',
      redis: !isRedisEnabled() ? 'disabled' : isRedisReady() ? 'connected' : 'disconnected',
      ai: getAiMetrics(),
      socket: getSocketMetrics(),
      queues: {
        pendingEvaluations,
        failedEvaluations,
        openSupportCases,
        queuedJobs,
        runningJobs,
        failedJobs,
      },
      api: getRequestMetrics(),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
};

// ─── GET /api/admin/search ────────────────────────────────────────
exports.globalAdminSearch = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  if (q.length < 2) {
    return next(new AppError('Search query must be at least 2 characters.', 400));
  }

  const safeQ = escapeRegex(q);
  const regex = { $regex: safeQ, $options: 'i' };
  const role = req.admin?.role;

  const results: Partial<Record<'users' | 'resumes' | 'supportCases' | 'transactions', unknown[]>> = {};
  const tasks: Promise<void>[] = [];

  if (hasPermission(role, 'view:users')) {
    tasks.push(
      User.find({ $or: [{ name: regex }, { email: regex }] })
        .select('name email role isActive isBanned createdAt')
        .limit(8)
        .lean()
        .then((rows) => { results.users = rows; }),
    );
    tasks.push(
      Resume.find({ originalName: regex })
        .populate({ path: 'userId', select: 'name email' })
        .select('originalName parseStatus userId createdAt')
        .limit(8)
        .lean()
        .then((rows) => { results.resumes = rows; }),
    );
  }

  if (hasPermission(role, 'view:support')) {
    tasks.push(
      SupportCase.find({ subject: regex })
        .populate({ path: 'userId', select: 'name email' })
        .select('subject status severity category userId createdAt')
        .limit(8)
        .lean()
        .then((rows) => { results.supportCases = rows; }),
    );
  }

  if (hasPermission(role, 'view:payments')) {
    tasks.push(
      Transaction.find({ transactionId: regex })
        .populate({ path: 'userId', select: 'name email' })
        .select('transactionId amount status userId createdAt')
        .limit(8)
        .lean()
        .then((rows) => { results.transactions = rows; }),
    );
  }

  await Promise.all(tasks);
  res.status(200).json({ success: true, query: q, results });
};

// ─── GET /api/admin/logs/export ───────────────────────────────────
exports.exportAuditLogs = async (req: ExpressRequest, res: ExpressResponse) => {
  const category = String(req.query.category || '');
  const filter: QueryFilter<AdminAuditRecord> = {};
  if (category && category !== 'all') filter.category = category;

  const logs = await AuditLog.find(filter)
    .sort('-createdAt')
    .limit(500)
    .populate({ path: 'actorId', select: 'name email role' })
    .lean();

  res.status(200).json({
    success: true,
    count: logs.length,
    exportedAt: new Date().toISOString(),
    logs,
  });
};

// ─── GET /api/admin/jobs ──────────────────────────────────────────
exports.getBackgroundJobs = async (req: ExpressRequest, res: ExpressResponse) => {
  const status = String(req.query.status || '');
  const allowedStatuses = new Set(['queued', 'running', 'completed', 'failed', 'dead_letter']);
  const filter: QueryFilter<AdminBackgroundJobRecord> = {};
  if (status && status !== 'all' && allowedStatuses.has(status)) {
    filter.status = status;
  }

  const [jobs, queuedCount, runningCount, completedCount, failedCount, deadLetterCount] = await Promise.all([
    BackgroundJob.find(filter)
      .select('-payload')
      .sort('-createdAt')
      .limit(50)
      .lean(),
    BackgroundJob.countDocuments({ status: 'queued' }),
    BackgroundJob.countDocuments({ status: 'running' }),
    BackgroundJob.countDocuments({ status: 'completed' }),
    BackgroundJob.countDocuments({ status: 'failed' }),
    BackgroundJob.countDocuments({ status: 'dead_letter' }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      jobs,
      counts: {
        queued: queuedCount,
        running: runningCount,
        completed: completedCount,
        failed: failedCount,
        dead_letter: deadLetterCount,
      },
      deadLetterCount,
      failedCount,
    },
  });
};

// ─── GET /api/admin/assessments ───────────────────────────────────
exports.getAdminAssessments = async (req: ExpressRequest, res: ExpressResponse) => {
  const page = Math.max(1, parseInt(String(req.query.page || ''), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || ''), 10) || 20));
  const subject = String(req.query.subject || '').trim();
  const status = String(req.query.status || '').trim();
  const filter: Record<string, unknown> = {};
  if (subject && subject !== 'all') filter.subject = subject;
  if (['in_progress', 'completed'].includes(status)) filter.status = status;
  const [assessments, total] = await Promise.all([
    TechnicalAssessment.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email' })
      .select('userId subject difficulty status score accuracy weakTopics startedAt completedAt durationMinutes createdAt')
      .lean(),
    TechnicalAssessment.countDocuments(filter),
  ]);
  res.status(200).json({ success: true, data: { assessments, total, page, pages: Math.ceil(total / limit) } });
};

// ─── GET /api/admin/applications ──────────────────────────────────
exports.getAdminApplications = async (req: ExpressRequest, res: ExpressResponse) => {
  const page = Math.max(1, parseInt(String(req.query.page || ''), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || ''), 10) || 20));
  const status = String(req.query.status || '').trim();
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;
  const [applications, total, statusCounts] = await Promise.all([
    JobApplication.find(filter)
      .sort('-updatedAt')
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email' })
      .select('userId companyName jobTitle location status applicationDate deadline reminderAt interviewSchedule statusHistory createdAt updatedAt')
      .lean(),
    JobApplication.countDocuments(filter),
    JobApplication.aggregate([
      { $match: {} },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);
  res.status(200).json({
    success: true,
    data: {
      applications,
      total,
      page,
      pages: Math.ceil(total / limit),
      statusCounts: Object.fromEntries(statusCounts.map((row: { _id: string; count: number }) => [row._id, row.count])),
    },
  });
};

// ─── POST /api/admin/jobs/:id/retry ───────────────────────────────
exports.retryBackgroundJob = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid job ID.', 400));
  const { retryJobSafely } = require('../services/jobQueue.service');
  const result = await retryJobSafely(req.params.id);
  if (!result.found) return next(new AppError('Background job not found.', 404));
  if (!result.changed) return next(new AppError('Only failed or dead-letter jobs can be safely retried.', 409));
  await recordAuditEvent({
    category: 'admin',
    action: 'ADMIN_BACKGROUND_JOB_RETRY',
    status: 'success',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'BackgroundJob',
    targetId: req.params.id,
    details: `Admin re-queued background job ${req.params.id}`,
    req,
  });
  res.status(202).json({ success: true, changed: true, job: result.job });
};

// ─── GET /api/admin/notifications/health ──────────────────────────
exports.getNotificationHealth = async (req: ExpressRequest, res: ExpressResponse) => {
  const [sentCount, partialCount, failedCount, skippedCount, pendingCount, recentDeliveries] = await Promise.all([
    Notification.countDocuments({ deliveryStatus: 'sent' }),
    Notification.countDocuments({ deliveryStatus: 'partial' }),
    Notification.countDocuments({ deliveryStatus: 'failed' }),
    Notification.countDocuments({ deliveryStatus: 'skipped' }),
    Notification.countDocuments({ deliveryStatus: 'pending' }),
    Notification.find({})
      .select('_id type category channel deliveryStatus emailStatus attempts lastError deliveredAt createdAt')
      .sort('-createdAt')
      .limit(20)
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      emailConfigured: isEmailConfigured(),
      counts: {
        sent: sentCount,
        partial: partialCount,
        failed: failedCount,
        skipped: skippedCount,
        pending: pendingCount,
      },
      recentDeliveries,
    },
  });
};
