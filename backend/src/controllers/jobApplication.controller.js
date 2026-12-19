const mongoose = require('mongoose');
const JobApplication = require('../models/JobApplication.model');
const Resume = require('../models/Resume.model');
const Session = require('../models/Session.model');
const AppError = require('../utils/AppError');
const { enqueueNotification } = require('../services/notification.service');

const STATUSES = ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'];
const SORTS = {
  updatedAt: { updatedAt: -1 },
  createdAt: { createdAt: -1 },
  applicationDate: { applicationDate: -1, createdAt: -1 },
  deadline: { deadline: 1, createdAt: -1 },
  companyName: { companyName: 1, createdAt: -1 },
};

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function readText(body, key, maxLength, { required = false, nullable = false } = {}) {
  if (!has(body, key)) {
    if (required) throw new AppError(`${key} is required.`, 400);
    return undefined;
  }
  const value = body[key] == null ? '' : String(body[key]).trim();
  if (!value && required) throw new AppError(`${key} is required.`, 400);
  if (value.length > maxLength) throw new AppError(`${key} must be ${maxLength} characters or fewer.`, 400);
  return nullable && !value ? '' : value;
}

function readDate(body, key) {
  if (!has(body, key)) return undefined;
  if (body[key] === null || body[key] === '') return null;
  const date = new Date(body[key]);
  if (Number.isNaN(date.getTime())) throw new AppError(`${key} must be a valid date.`, 400);
  return date;
}

function readIds(body, key, maxCount) {
  if (!has(body, key)) return undefined;
  if (!Array.isArray(body[key]) || body[key].length > maxCount) {
    throw new AppError(`${key} must be a list of no more than ${maxCount} records.`, 400);
  }
  const ids = [...new Set(body[key].map(String))];
  if (ids.some((id) => !mongoose.isValidObjectId(id))) throw new AppError(`${key} contains an invalid ID.`, 400);
  return ids;
}

function readSchedule(body) {
  if (!has(body, 'interviewSchedule')) return undefined;
  if (!Array.isArray(body.interviewSchedule) || body.interviewSchedule.length > 20) {
    throw new AppError('Interview schedule must contain no more than 20 rounds.', 400);
  }
  return body.interviewSchedule.map((round) => {
    if (!round || typeof round !== 'object' || Array.isArray(round)) {
      throw new AppError('Each interview round must be an object.', 400);
    }
    const roundName = String(round.roundName || '').trim();
    const notes = String(round.notes || '').trim();
    const scheduledAt = new Date(round.scheduledAt);
    if (!roundName || roundName.length > 80) throw new AppError('Each interview round needs a name up to 80 characters.', 400);
    if (!round.scheduledAt || Number.isNaN(scheduledAt.getTime())) throw new AppError('Each interview round needs a valid scheduled date.', 400);
    if (notes.length > 500) throw new AppError('Interview round notes must be 500 characters or fewer.', 400);
    const status = round.status || 'scheduled';
    if (!['scheduled', 'completed', 'cancelled'].includes(status)) throw new AppError('Invalid interview round status.', 400);
    return { roundName, notes, scheduledAt, status };
  });
}

function readPayload(body, { create = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError('Invalid application data.', 400);
  const payload = {};
  const textFields = {
    companyName: [120, create],
    jobTitle: [160, create],
    location: [120, false],
    notes: [4000, false],
  };
  for (const [key, [maxLength, required]] of Object.entries(textFields)) {
    const value = readText(body, key, maxLength, { required });
    if (value !== undefined) payload[key] = value;
  }

  if (has(body, 'jobUrl')) {
    const jobUrl = readText(body, 'jobUrl', 500);
    if (jobUrl) {
      let parsed;
      try { parsed = new URL(jobUrl); } catch { throw new AppError('Job URL must be a valid HTTPS URL.', 400); }
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        throw new AppError('Job URL must be a valid HTTPS URL.', 400);
      }
      payload.jobUrl = parsed.toString();
    } else payload.jobUrl = '';
  }

  if (has(body, 'status')) {
    if (!STATUSES.includes(body.status)) throw new AppError('Invalid application status.', 400);
    payload.status = body.status;
  }
  for (const key of ['applicationDate', 'deadline', 'reminderAt']) {
    const value = readDate(body, key);
    if (value !== undefined) payload[key] = value;
  }
  if (has(body, 'resumeId')) {
    const resumeId = body.resumeId ? String(body.resumeId) : '';
    if (resumeId && !mongoose.isValidObjectId(resumeId)) throw new AppError('Invalid resume ID.', 400);
    payload.resumeId = resumeId || null;
  }
  const linkedSessionIds = readIds(body, 'linkedSessionIds', 20);
  if (linkedSessionIds !== undefined) payload.linkedSessionIds = linkedSessionIds;
  const interviewSchedule = readSchedule(body);
  if (interviewSchedule !== undefined) payload.interviewSchedule = interviewSchedule;
  return payload;
}

async function validateOwnedReferences(userId, { resumeId, linkedSessionIds }) {
  if (resumeId && !(await Resume.exists({ _id: resumeId, userId }))) {
    throw new AppError('Selected resume was not found.', 400);
  }
  if (linkedSessionIds?.length) {
    const ownedCount = await Session.countDocuments({ _id: { $in: linkedSessionIds }, userId });
    if (ownedCount !== linkedSessionIds.length) throw new AppError('One or more selected interview sessions were not found.', 400);
  }
}

exports.getApplications = async (req, res, next) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return next(new AppError('Page must be positive and limit must be between 1 and 100.', 400));
  }
  const status = req.query.status || 'all';
  if (status !== 'all' && !STATUSES.includes(status)) return next(new AppError('Invalid application status filter.', 400));
  const search = String(req.query.search || '').trim();
  if (search.length > 100) return next(new AppError('Search must be 100 characters or fewer.', 400));
  const sort = SORTS[req.query.sort] || SORTS.updatedAt;
  const filter = { userId: req.user._id };
  if (status !== 'all') filter.status = status;
  if (search) {
    const literal = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ companyName: literal }, { jobTitle: literal }, { location: literal }];
  }

  const now = new Date();
  const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const activeStatuses = ['saved', 'applied', 'assessment', 'interview'];
  const [applications, total, statusCounts, dueSoon, overdue, followUpsDue] = await Promise.all([
    JobApplication.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    JobApplication.countDocuments(filter),
    JobApplication.aggregate([
      { $match: { userId: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    JobApplication.countDocuments({
      userId: req.user._id,
      status: { $in: activeStatuses },
      deadline: { $gte: now, $lte: soon },
    }),
    JobApplication.countDocuments({
      userId: req.user._id,
      status: { $in: activeStatuses },
      deadline: { $lt: now },
    }),
    JobApplication.countDocuments({
      userId: req.user._id,
      status: { $in: activeStatuses },
      reminderAt: { $lte: now },
    }),
  ]);
  const summary = Object.fromEntries(STATUSES.map((item) => [item, 0]));
  for (const row of statusCounts) summary[row._id] = row.count;
  summary.dueSoon = dueSoon;
  summary.overdue = overdue;
  summary.followUpsDue = followUpsDue;

  res.json({
    success: true,
    applications,
    summary,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
};

exports.createApplication = async (req, res, next) => {
  const payload = readPayload(req.body, { create: true });
  payload.userId = req.user._id;
  payload.statusHistory = [{ status: payload.status || 'saved', changedAt: new Date() }];
  await validateOwnedReferences(req.user._id, payload);
  const application = await JobApplication.create(payload);
  res.status(201).json({ success: true, application });
};

exports.getApplication = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid application ID.', 400));
  const application = await JobApplication.findOne({ _id: req.params.id, userId: req.user._id });
  if (!application) return next(new AppError('Application not found.', 404));
  res.json({ success: true, application });
};

exports.updateApplication = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid application ID.', 400));
  const application = await JobApplication.findOne({ _id: req.params.id, userId: req.user._id });
  if (!application) return next(new AppError('Application not found.', 404));
  const payload = readPayload(req.body);
  await validateOwnedReferences(req.user._id, {
    resumeId: has(payload, 'resumeId') ? payload.resumeId : application.resumeId,
    linkedSessionIds: has(payload, 'linkedSessionIds') ? payload.linkedSessionIds : application.linkedSessionIds.map(String),
  });
  const previousStatus = application.status;
  Object.assign(application, payload);
  if (payload.status && payload.status !== previousStatus) {
    application.statusHistory = [
      ...(application.statusHistory || []),
      { status: payload.status, changedAt: new Date() },
    ];
  }
  await application.save();

  if (payload.status && payload.status !== previousStatus) {
    enqueueNotification({
      userId: req.user._id,
      type: 'application_updated',
      category: 'application',
      title: `Application updated: ${application.companyName}`,
      message: `${application.jobTitle} moved from ${previousStatus} to ${payload.status}.`,
      link: '/applications',
      dedupeKey: `app-status:${application._id}:${payload.status}:${new Date().toISOString().slice(0, 13)}`,
      sendEmailNotification: ['interview', 'offer'].includes(payload.status),
    }).catch(() => {});
  }

  res.json({ success: true, application });
};

exports.getCalendarEvents = async (req, res) => {
  const apps = await JobApplication.find({ userId: req.user._id })
    .select('companyName jobTitle status deadline reminderAt interviewSchedule')
    .lean();
  const events = [];
  for (const app of apps) {
    if (app.deadline) {
      events.push({ type: 'deadline', date: app.deadline, companyName: app.companyName, jobTitle: app.jobTitle, applicationId: app._id });
    }
    if (app.reminderAt) {
      events.push({ type: 'reminder', date: app.reminderAt, companyName: app.companyName, jobTitle: app.jobTitle, applicationId: app._id });
    }
    for (const round of app.interviewSchedule || []) {
      if (round.status !== 'cancelled') {
        events.push({ type: 'interview', date: round.scheduledAt, roundName: round.roundName, companyName: app.companyName, jobTitle: app.jobTitle, applicationId: app._id, status: round.status });
      }
    }
  }
  events.sort((a, b) => new Date(a.date) - new Date(b.date));
  res.status(200).json({ success: true, events });
};

exports.deleteApplication = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid application ID.', 400));
  const application = await JobApplication.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!application) return next(new AppError('Application not found.', 404));
  res.json({ success: true, message: 'Application removed.' });
};
