import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Model, QueryFilter, Types } from 'mongoose';

const mongoose = require('mongoose');
type ApplicationStatus = 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn';
type InterviewRound = {
  roundName: string;
  scheduledAt: Date;
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
};
type JobApplicationRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  companyName: string;
  jobTitle: string;
  location: string;
  jobUrl: string;
  status: ApplicationStatus;
  applicationDate?: Date | null;
  deadline?: Date | null;
  reminderAt?: Date | null;
  notes: string;
  resumeId?: Types.ObjectId | null;
  linkedSessionIds: Types.ObjectId[];
  interviewSchedule: InterviewRound[];
  statusHistory: { status: ApplicationStatus; changedAt: Date }[];
  createdAt: Date;
  updatedAt: Date;
};
type ApplicationPayload = {
  [key: string]: unknown;
  companyName?: string;
  jobTitle?: string;
  location?: string;
  notes?: string;
  jobUrl?: string;
  status?: ApplicationStatus;
  applicationDate?: Date | null;
  deadline?: Date | null;
  reminderAt?: Date | null;
  resumeId?: Types.ObjectId | string | null;
  linkedSessionIds?: (Types.ObjectId | string)[];
  interviewSchedule?: InterviewRound[];
  userId?: Types.ObjectId;
  statusHistory?: { status: ApplicationStatus; changedAt: Date }[];
};
type ApplicationReferenceInput = Pick<ApplicationPayload, 'resumeId' | 'linkedSessionIds'>;
type ApplicationScheduleEvent = {
  type: 'deadline' | 'reminder' | 'interview';
  date: Date;
  companyName: string;
  jobTitle: string;
  applicationId: Types.ObjectId;
  roundName?: string;
  status?: string;
};
type SortOption = keyof typeof SORTS;

const JobApplication: Model<JobApplicationRecord> = require('../models/JobApplication.model');
const Resume: Model<{ userId: Types.ObjectId }> = require('../models/Resume.model');
const Session: Model<{ userId: Types.ObjectId }> = require('../models/Session.model');
const AppError = require('../utils/AppError');
const { enqueueNotification } = require('../services/notification.service');

const STATUSES: ApplicationStatus[] = ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'];
const SORTS = {
  updatedAt: { updatedAt: -1 },
  createdAt: { createdAt: -1 },
  applicationDate: { applicationDate: -1, createdAt: -1 },
  deadline: { deadline: 1, createdAt: -1 },
  companyName: { companyName: 1, createdAt: -1 },
} as const;

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isApplicationStatus = (value: unknown): value is ApplicationStatus =>
  typeof value === 'string' && STATUSES.some((status) => status === value);
const isSortOption = (value: string): value is SortOption =>
  Object.prototype.hasOwnProperty.call(SORTS, value);

function readText(
  body: Record<string, unknown>,
  key: string,
  maxLength: number,
  { required = false, nullable = false }: { required?: boolean; nullable?: boolean } = {},
) {
  if (!has(body, key)) {
    if (required) throw new AppError(`${key} is required.`, 400);
    return undefined;
  }
  const value = body[key] == null ? '' : String(body[key]).trim();
  if (!value && required) throw new AppError(`${key} is required.`, 400);
  if (value.length > maxLength) throw new AppError(`${key} must be ${maxLength} characters or fewer.`, 400);
  return nullable && !value ? '' : value;
}

function readDate(body: Record<string, unknown>, key: string): Date | null | undefined {
  if (!has(body, key)) return undefined;
  if (body[key] === null || body[key] === '') return null;
  const rawDate = body[key];
  const date = new Date(
    rawDate instanceof Date || typeof rawDate === 'string' || typeof rawDate === 'number'
      ? rawDate
      : String(rawDate),
  );
  if (Number.isNaN(date.getTime())) throw new AppError(`${key} must be a valid date.`, 400);
  return date;
}

function readIds(body: Record<string, unknown>, key: string, maxCount: number): string[] | undefined {
  if (!has(body, key)) return undefined;
  if (!Array.isArray(body[key]) || body[key].length > maxCount) {
    throw new AppError(`${key} must be a list of no more than ${maxCount} records.`, 400);
  }
  const ids = [...new Set(body[key].map(String))];
  if (ids.some((id) => !mongoose.isValidObjectId(id))) throw new AppError(`${key} contains an invalid ID.`, 400);
  return ids;
}

function readSchedule(body: Record<string, unknown>): InterviewRound[] | undefined {
  if (!has(body, 'interviewSchedule')) return undefined;
  if (!Array.isArray(body.interviewSchedule) || body.interviewSchedule.length > 20) {
    throw new AppError('Interview schedule must contain no more than 20 rounds.', 400);
  }
  return body.interviewSchedule.map((round: unknown) => {
    if (!isRecord(round)) {
      throw new AppError('Each interview round must be an object.', 400);
    }
    const roundName = String(round.roundName || '').trim();
    const notes = String(round.notes || '').trim();
    const rawScheduledAt = round.scheduledAt;
    const scheduledAt = new Date(
      rawScheduledAt instanceof Date || typeof rawScheduledAt === 'string' || typeof rawScheduledAt === 'number'
        ? rawScheduledAt
        : String(rawScheduledAt),
    );
    if (!roundName || roundName.length > 80) throw new AppError('Each interview round needs a name up to 80 characters.', 400);
    if (!round.scheduledAt || Number.isNaN(scheduledAt.getTime())) throw new AppError('Each interview round needs a valid scheduled date.', 400);
    if (notes.length > 500) throw new AppError('Interview round notes must be 500 characters or fewer.', 400);
    const status = round.status || 'scheduled';
    if (typeof status !== 'string' || !['scheduled', 'completed', 'cancelled'].includes(status)) throw new AppError('Invalid interview round status.', 400);
    return { roundName, notes, scheduledAt, status: status as InterviewRound['status'] };
  });
}

function readPayload(
  body: unknown,
  { create = false }: { create?: boolean } = {},
): ApplicationPayload {
  if (!isRecord(body)) throw new AppError('Invalid application data.', 400);
  const requestBody = body;
  const payload: ApplicationPayload = {};
  const textFields: Record<string, [number, boolean]> = {
    companyName: [120, create],
    jobTitle: [160, create],
    location: [120, false],
    notes: [4000, false],
  };
  for (const [key, [maxLength, required]] of Object.entries(textFields)) {
    const value = readText(requestBody, key, maxLength, { required });
    if (value !== undefined) payload[key] = value;
  }

  if (has(requestBody, 'jobUrl')) {
    const jobUrl = readText(requestBody, 'jobUrl', 500);
    if (jobUrl) {
      let parsed;
      try { parsed = new URL(jobUrl); } catch { throw new AppError('Job URL must be a valid HTTPS URL.', 400); }
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        throw new AppError('Job URL must be a valid HTTPS URL.', 400);
      }
      payload.jobUrl = parsed.toString();
    } else payload.jobUrl = '';
  }

  if (has(requestBody, 'status')) {
    const statusValue = requestBody.status;
    if (!isApplicationStatus(statusValue)) throw new AppError('Invalid application status.', 400);
    payload.status = statusValue;
  }
  for (const key of ['applicationDate', 'deadline', 'reminderAt']) {
    const value = readDate(requestBody, key);
    if (value !== undefined) payload[key] = value;
  }
  if (has(requestBody, 'resumeId')) {
    const resumeId = requestBody.resumeId ? String(requestBody.resumeId) : '';
    if (resumeId && !mongoose.isValidObjectId(resumeId)) throw new AppError('Invalid resume ID.', 400);
    payload.resumeId = resumeId || null;
  }
  const linkedSessionIds = readIds(requestBody, 'linkedSessionIds', 20);
  if (linkedSessionIds !== undefined) payload.linkedSessionIds = linkedSessionIds;
  const interviewSchedule = readSchedule(requestBody);
  if (interviewSchedule !== undefined) payload.interviewSchedule = interviewSchedule;
  return payload;
}

async function validateOwnedReferences(
  userId: Types.ObjectId,
  { resumeId, linkedSessionIds }: ApplicationReferenceInput,
) {
  if (resumeId && !(await Resume.exists({ _id: resumeId, userId }))) {
    throw new AppError('Selected resume was not found.', 400);
  }
  if (linkedSessionIds?.length) {
    const ownedCount = await Session.countDocuments({ _id: { $in: linkedSessionIds }, userId });
    if (ownedCount !== linkedSessionIds.length) throw new AppError('One or more selected interview sessions were not found.', 400);
  }
}

exports.getApplications = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return next(new AppError('Page must be positive and limit must be between 1 and 100.', 400));
  }
  const requestedStatus = req.query.status;
  if (requestedStatus !== undefined && requestedStatus !== 'all' && !isApplicationStatus(requestedStatus)) {
    return next(new AppError('Invalid application status filter.', 400));
  }
  const status = typeof requestedStatus === 'string' ? requestedStatus : 'all';
  const search = String(req.query.search || '').trim();
  if (search.length > 100) return next(new AppError('Search must be 100 characters or fewer.', 400));
  const requestedSort = req.query.sort;
  const sort = typeof requestedSort === 'string' && isSortOption(requestedSort)
    ? SORTS[requestedSort]
    : SORTS.updatedAt;
  const filter: QueryFilter<JobApplicationRecord> = { userId: req.user._id };
  if (status !== 'all') filter.status = status;
  if (search) {
    const literal = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ companyName: literal }, { jobTitle: literal }, { location: literal }];
  }

  const now = new Date();
  const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const activeStatuses: ApplicationStatus[] = ['saved', 'applied', 'assessment', 'interview'];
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
  const summary: Record<string, number> = Object.fromEntries(STATUSES.map((item) => [item, 0]));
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

exports.createApplication = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const payload = readPayload(req.body, { create: true });
  payload.userId = req.user._id;
  payload.statusHistory = [{ status: payload.status || 'saved', changedAt: new Date() }];
  await validateOwnedReferences(req.user._id, payload);
  const application = await JobApplication.create(payload);
  res.status(201).json({ success: true, application });
};

exports.getApplication = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid application ID.', 400));
  const application = await JobApplication.findOne({ _id: req.params.id, userId: req.user._id });
  if (!application) return next(new AppError('Application not found.', 404));
  res.json({ success: true, application });
};

exports.updateApplication = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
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

exports.getCalendarEvents = async (req: ExpressRequest, res: ExpressResponse) => {
  const apps = await JobApplication.find({ userId: req.user._id })
    .select('companyName jobTitle status deadline reminderAt interviewSchedule')
    .lean();
  const events: ApplicationScheduleEvent[] = [];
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
  events.sort((a, b) => a.date.getTime() - b.date.getTime());
  res.status(200).json({ success: true, events });
};

exports.deleteApplication = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid application ID.', 400));
  const application = await JobApplication.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!application) return next(new AppError('Application not found.', 404));
  res.json({ success: true, message: 'Application removed.' });
};
