import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const mongoose = require('mongoose');
const SupportCase = require('../models/SupportCase.model');
const AppError = require('../utils/AppError');
const { recordAuditEvent } = require('../services/audit.service');
const { enqueueNotification } = require('../services/notification.service');

const escapeRegex = (value: string) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ─── Candidate: GET /api/support ──────────────────────────────────
exports.getMySupportCases = async (req: ExpressRequest, res: ExpressResponse) => {
  const cases = await SupportCase.find({ userId: req.user._id })
    .select('-internalNotes')
    .sort('-updatedAt')
    .limit(50)
    .lean();

  res.status(200).json({ success: true, cases });
};

// ─── Candidate: POST /api/support ─────────────────────────────────
exports.createSupportCase = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { subject, category = 'other', severity = 'medium', message } = req.body || {};
  if (!subject || !String(subject).trim()) {
    return next(new AppError('Subject is required.', 400));
  }
  if (!message || !String(message).trim()) {
    return next(new AppError('Message is required.', 400));
  }

  const created = await SupportCase.create({
    userId: req.user._id,
    subject: String(subject).trim().slice(0, 160),
    category,
    severity: ['low', 'medium', 'high', 'critical'].includes(severity) ? severity : 'medium',
    status: 'open',
    messages: [
      {
        senderRole: 'candidate',
        senderId: req.user._id,
        senderName: req.user.name || 'Candidate',
        body: String(message).trim().slice(0, 4000),
      },
    ],
  });

  const safeCase = created.toObject();
  delete safeCase.internalNotes;
  enqueueNotification({
    userId: req.user._id,
    type: 'system',
    category: 'account',
    title: 'Support ticket created',
    message: `Your support ticket "${created.subject}" was received.`,
    link: '/support',
    dedupeKey: `support-created:${created._id}`,
  }).catch(() => {});
  recordAuditEvent({
    category: 'support',
    action: 'SUPPORT_CASE_CREATED',
    status: 'success',
    outcome: 'success',
    userId: req.user._id,
    targetType: 'SupportCase',
    targetId: created._id,
    details: `Candidate created support case "${created.subject}"`,
    req,
  }).catch(() => {});
  res.status(201).json({ success: true, supportCase: safeCase });
};

// ─── Candidate: POST /api/support/:id/messages ────────────────────
exports.replyToMySupportCase = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid support case ID.', 400));
  }
  const body = String(req.body?.message || '').trim();
  if (!body) {
    return next(new AppError('Message is required.', 400));
  }

  const supportCase = await SupportCase.findOne({ _id: req.params.id, userId: req.user._id });
  if (!supportCase) {
    return next(new AppError('Support case not found.', 404));
  }

  supportCase.messages.push({
    senderRole: 'candidate',
    senderId: req.user._id,
    senderName: req.user.name || 'Candidate',
    body: body.slice(0, 4000),
  });
  if (supportCase.status === 'waiting_user' || supportCase.status === 'resolved') {
    supportCase.status = 'open';
  }
  await supportCase.save();

  const safeCase = supportCase.toObject();
  delete safeCase.internalNotes;
  enqueueNotification({
    userId: req.user._id,
    type: 'system',
    category: 'account',
    title: 'Support ticket updated',
    message: `A new response was added to "${supportCase.subject}".`,
    link: '/support',
    dedupeKey: `support-candidate-reply:${supportCase._id}:${supportCase.messages.length}`,
  }).catch(() => {});
  res.status(200).json({ success: true, supportCase: safeCase });
};

// ─── Admin: GET /api/admin/support ────────────────────────────────
exports.adminListSupportCases = async (req: ExpressRequest, res: ExpressResponse) => {
  const page = Math.max(1, parseInt(String(req.query.page || ''), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || ''), 10) || 20));
  const skip = (page - 1) * limit;
  const status = req.query.status;
  const severity = req.query.severity;
  const search = String(req.query.search || '').trim().slice(0, 100);

  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;
  if (severity && severity !== 'all') filter.severity = severity;
  if (search) {
    const safeSearch = escapeRegex(search);
    filter.subject = { $regex: safeSearch, $options: 'i' };
  }

  const [cases, total, openCount] = await Promise.all([
    SupportCase.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email role' })
      .populate({ path: 'assignedAdminId', select: 'name email role' })
      .lean(),
    SupportCase.countDocuments(filter),
    SupportCase.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
  ]);

  res.status(200).json({
    success: true,
    data: { cases, total, openCount, page, pages: Math.ceil(total / limit) },
  });
};

// ─── Admin: GET /api/admin/support/:id ────────────────────────────
exports.adminGetSupportCase = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid support case ID.', 400));
  }
  const supportCase = await SupportCase.findById(req.params.id)
    .populate({ path: 'userId', select: 'name email role isActive isBanned' })
    .populate({ path: 'assignedAdminId', select: 'name email role' })
    .lean();

  if (!supportCase) return next(new AppError('Support case not found.', 404));
  res.status(200).json({ success: true, supportCase });
};

// ─── Admin: PATCH /api/admin/support/:id ──────────────────────────
exports.adminUpdateSupportCase = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid support case ID.', 400));
  }
  const supportCase = await SupportCase.findById(req.params.id);
  if (!supportCase) return next(new AppError('Support case not found.', 404));

  const before = {
    status: supportCase.status,
    severity: supportCase.severity,
    assignedAdminId: supportCase.assignedAdminId,
  };

  const { status, severity, assignedAdminId, resolution } = req.body || {};
  if (status && ['open', 'in_progress', 'waiting_user', 'resolved', 'closed'].includes(status)) {
    supportCase.status = status;
    if ((status === 'resolved' || status === 'closed') && !supportCase.resolvedAt) {
      supportCase.resolvedAt = new Date();
    }
  }
  if (severity && ['low', 'medium', 'high', 'critical'].includes(severity)) {
    supportCase.severity = severity;
  }
  if (assignedAdminId !== undefined) {
    supportCase.assignedAdminId = assignedAdminId && mongoose.isValidObjectId(assignedAdminId)
      ? assignedAdminId
      : null;
  }
  if (resolution !== undefined) {
    supportCase.resolution = String(resolution).trim().slice(0, 2000);
  }

  await supportCase.save();

  await recordAuditEvent({
    category: 'support',
    action: 'ADMIN_SUPPORT_CASE_UPDATED',
    status: 'success',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'SupportCase',
    targetId: supportCase._id,
    before,
    after: {
      status: supportCase.status,
      severity: supportCase.severity,
      assignedAdminId: supportCase.assignedAdminId,
    },
    details: `Admin updated support case "${supportCase.subject}" (${supportCase.status})`,
    req,
  });

  res.status(200).json({ success: true, supportCase });
};

// ─── Admin: POST /api/admin/support/:id/messages ──────────────────
exports.adminReplySupportCase = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid support case ID.', 400));
  }
  const body = String(req.body?.message || '').trim();
  if (!body) return next(new AppError('Reply message is required.', 400));

  const supportCase = await SupportCase.findById(req.params.id);
  if (!supportCase) return next(new AppError('Support case not found.', 404));

  supportCase.messages.push({
    senderRole: 'admin',
    senderId: req.admin._id,
    senderName: req.admin.name || 'Support Admin',
    body: body.slice(0, 4000),
  });
  if (supportCase.status === 'open') {
    supportCase.status = 'waiting_user';
  }
  await supportCase.save();

  await recordAuditEvent({
    category: 'support',
    action: 'ADMIN_SUPPORT_CASE_REPLIED',
    status: 'success',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'SupportCase',
    targetId: supportCase._id,
    details: `Admin replied to support case "${supportCase.subject}"`,
    req,
  });
  enqueueNotification({
    userId: supportCase.userId,
    type: 'system',
    category: 'account',
    title: 'Support team replied',
    message: `The support team responded to "${supportCase.subject}".`,
    link: '/support',
    dedupeKey: `support-admin-reply:${supportCase._id}:${supportCase.messages.length}`,
  }).catch(() => {});

  res.status(200).json({ success: true, supportCase });
};

// ─── Admin: POST /api/admin/support/:id/notes ─────────────────────
exports.adminAddSupportNote = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid support case ID.', 400));
  }
  const note = String(req.body?.note || '').trim();
  if (!note) return next(new AppError('Internal note is required.', 400));

  const supportCase = await SupportCase.findById(req.params.id);
  if (!supportCase) return next(new AppError('Support case not found.', 404));

  supportCase.internalNotes.push({
    adminId: req.admin._id,
    adminName: req.admin.name || 'Admin',
    note: note.slice(0, 2000),
  });
  await supportCase.save();

  res.status(200).json({ success: true, supportCase });
};
