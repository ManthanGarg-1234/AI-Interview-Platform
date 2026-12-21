import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Model, QueryFilter, Types } from 'mongoose';

const mongoose    = require('mongoose');
type AdminUserRecord = {
  _id: Types.ObjectId;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  isBanned: boolean;
  isPremium: boolean;
  credits: number;
  refreshTokens: string[];
  supportNotes: { note: string; adminId: Types.ObjectId; adminName: string; createdAt?: Date }[];
  deletedAt?: Date | null;
  createdAt: Date;
  lastLogin?: Date;
  xp?: number;
  totalSessions?: number;
};
type AdminSessionRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId | { name: string; email: string };
  interviewId?: Types.ObjectId | { jobTitle: string };
  status: string;
  evaluationStatus?: string;
  overallScore?: number;
  createdAt: Date;
};
type AdminResumeRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId | { name: string; email: string };
  parseStatus?: string;
  createdAt: Date;
};
type AdminTransactionRecord = {
  status: string;
  amount: number;
  createdAt: Date;
};
type AdminAuditRecord = {
  _id: Types.ObjectId;
  category: string;
  status: string;
  actorId?: Types.ObjectId | { name: string; email: string; role: string };
  action: string;
  details?: string;
  createdAt: Date;
};
type AdminSupportCaseRecord = { status: string };
type AdminInterviewRecord = { userId: Types.ObjectId; createdAt: Date };
type Activity = {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
  score?: number;
};

const User: Model<AdminUserRecord> = require('../models/User.model');
const Interview: Model<AdminInterviewRecord> = require('../models/Interview.model');
const Session: Model<AdminSessionRecord> = require('../models/Session.model');
const Resume: Model<AdminResumeRecord> = require('../models/Resume.model');
const Transaction: Model<AdminTransactionRecord> = require('../models/Transaction.model');
const AuditLog: Model<AdminAuditRecord> = require('../models/AuditLog.model');
const SupportCase: Model<AdminSupportCaseRecord> = require('../models/SupportCase.model');
const AppError    = require('../utils/AppError');
const { recordAuditEvent } = require('../services/audit.service');
const { getAiMetrics } = require('../services/aiClient');
const { getSocketMetrics } = require('../socket');

const PROTECTED_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'aftab@admin.com').toLowerCase();
const escapeRegex = (value: string) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALLOWED_USER_SORT_FIELDS = new Set(['createdAt', 'name', 'email', 'lastLogin', 'xp', 'totalSessions']);


// ─── GET /api/admin/stats ──────────────────────────────────────────
exports.getStats = async (req: ExpressRequest, res: ExpressResponse) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    premiumUsers,
    totalInterviews,
    totalSessions,
    totalResumes,
    activeUsers,
    completedSessions,
    interviewsToday,
  ] = await Promise.all([
    User.countDocuments({ role: 'candidate' }),
    User.countDocuments({ role: 'candidate', isPremium: true }),
    Interview.countDocuments(),
    Session.countDocuments(),
    Resume.countDocuments(),
    User.countDocuments({ isActive: true, role: 'candidate' }),
    Session.countDocuments({ status: 'completed' }),
    Interview.countDocuments({ createdAt: { $gte: today } }),
  ]);
  const jobsCount = 0;

  const freeUsers = Math.max(0, totalUsers - premiumUsers);
  const applicationsCount = totalResumes + totalSessions;

  // Real aggregate platform revenue
  const revAgg = await Transaction.aggregate([
    { $match: { status: 'success' } },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);
  const totalRevenue = revAgg[0]?.total || 0;

  // Recent registrations (last 7 days)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const newUsers = await User.countDocuments({ createdAt: { $gte: sevenDaysAgo }, role: 'candidate' });

  // Average session score
  const scoreAgg = await Session.aggregate([
    { $match: { status: 'completed', overallScore: { $ne: null } } },
    { $group: { _id: null, avgScore: { $avg: '$overallScore' } } },
  ]);

  // Fetch recent data to build system activity feed
  const [recentRegs, recentSess, recentRes] = await Promise.all([
    User.find({ role: 'candidate' }).sort('-createdAt').limit(5),
    Session.find().sort('-createdAt').limit(5).populate<{ userId: { name: string; email: string }; interviewId: { jobTitle: string } }>({ path: 'userId', select: 'name email' }).populate({ path: 'interviewId', select: 'jobTitle' }),
    Resume.find().sort('-createdAt').limit(5).populate<{ userId: { name: string; email: string } }>({ path: 'userId', select: 'name email' }),
  ]);

  let activities: Activity[] = [];
  recentRegs.forEach(u => {
    activities.push({
      id: `user-${u._id}`,
      type: 'user',
      title: 'New Candidate Registered',
      message: `${u.name} (${u.email}) joined the platform`,
      timestamp: u.createdAt,
    });
  });
  recentSess.forEach(s => {
    if (s.userId) {
      activities.push({
        id: `session-${s._id}`,
        type: 'session',
        title: 'Interview Completed',
        message: `${s.userId.name} completed mock interview for ${s.interviewId?.jobTitle || 'Developer'}`,
        timestamp: s.createdAt,
        score: s.overallScore,
      });
    }
  });
  recentRes.forEach(r => {
    if (r.userId) {
      activities.push({
        id: `resume-${r._id}`,
        type: 'resume',
        title: 'Resume Uploaded',
        message: `${r.userId.name} uploaded a new resume file`,
        timestamp: r.createdAt,
      });
    }
  });

  // Sort unified activities in descending order
  activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  activities = activities.slice(0, 8);

  // Generate charts datasets (User Growth, Revenue, Interviews, Daily Activity)
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const [usersTrend, revTrend, intTrend] = await Promise.all([
    User.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo }, role: 'candidate' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      }
    ]),
    Transaction.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo }, status: 'success' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          total: { $sum: '$amount' }
        }
      }
    ]),
    Session.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  const userGrowthMap: Record<string, number> = {};
  usersTrend.forEach(u => { userGrowthMap[u._id] = u.count; });
  
  const revMap: Record<string, number> = {};
  revTrend.forEach(r => { revMap[r._id] = r.total; });

  const intMap: Record<string, number> = {};
  intTrend.forEach(i => { intMap[i._id] = i.count; });

  const monthData: { monthName: string; users: number; revenue: number; interviews: number }[] = [];
  let cumulativeUsers = await User.countDocuments({ createdAt: { $lt: sixMonthsAgo }, role: 'candidate' });

  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const monthName = monthNames[d.getMonth()];
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    
    const monthlyRegs = userGrowthMap[key] || 0;
    cumulativeUsers += monthlyRegs;

    monthData.push({
      monthName,
      users: cumulativeUsers,
      revenue: revMap[key] || 0,
      interviews: intMap[key] || 0
    });
  }

  const charts: {
  userGrowth: { month: string; users: number }[];
  revenue: { month: string; amount: number }[];
  interviews: { month: string; count: number }[];
  dailyActivity: { day: string; sessions: number; users: number }[];
  } = {
    userGrowth: monthData.map(m => ({ month: m.monthName, users: m.users })),
    revenue: monthData.map(m => ({ month: m.monthName, amount: m.revenue })),
    interviews: monthData.map(m => ({ month: m.monthName, count: m.interviews })),
    dailyActivity: [],
  };

  // Daily activity distribution (days of current week Mon-Sun)
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const startOfWeek = new Date();
  const dayOfWeek = startOfWeek.getDay();
  const diffOffset = startOfWeek.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
  startOfWeek.setDate(diffOffset);
  startOfWeek.setHours(0, 0, 0, 0);

  const [weekSessions, weekUsers] = await Promise.all([
    Session.aggregate([
      { $match: { createdAt: { $gte: startOfWeek } } },
      {
        $group: {
          _id: { $dayOfWeek: '$createdAt' },
          count: { $sum: 1 }
        }
      }
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: startOfWeek }, role: 'candidate' } },
      {
        $group: {
          _id: { $dayOfWeek: '$createdAt' },
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  const sessionDaysMap: Record<number, number> = {};
  weekSessions.forEach(s => { sessionDaysMap[s._id] = s.count; });
  
  const userDaysMap: Record<number, number> = {};
  weekUsers.forEach(u => { userDaysMap[u._id] = u.count; });

  const mongoDayMapping = [2, 3, 4, 5, 6, 7, 1]; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
  charts.dailyActivity = daysOfWeek.map((day, idx) => {
    const mongoDay = mongoDayMapping[idx];
    return {
      day,
      sessions: sessionDaysMap[mongoDay] || 0,
      users: userDaysMap[mongoDay] || 0,
    };
  });

  // System warning / error logs & operational counts from database
  const [failures, failedAiEvaluations, resumeFailures, pendingSupportCases, recentPrivilegedActions] = await Promise.all([
    AuditLog.find({ status: { $in: ['failed', 'warning'] } }).sort('-createdAt').limit(5),
    Session.countDocuments({ evaluationStatus: { $in: ['failed', 'partial'] } }),
    Resume.countDocuments({ parseStatus: 'failed' }),
    SupportCase.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
    AuditLog.find({ category: { $in: ['admin', 'security', 'support'] } })
      .sort('-createdAt')
      .limit(8)
      .populate({ path: 'actorId', select: 'name email role' })
      .lean(),
  ]);

  const recentErrors = failures.map(f => ({
    id: f._id,
    service: f.category.toUpperCase() + ' - ' + f.action,
    message: f.details,
    timestamp: f.createdAt,
    severity: f.status,
  }));

  const completionRate = totalSessions > 0
    ? Number(((completedSessions / totalSessions) * 100).toFixed(1))
    : 0;

  res.status(200).json({
    success: true,
    data: {
      totalUsers,
      premiumUsers,
      freeUsers,
      interviewsToday,
      totalInterviews,
      totalSessions,
      completedSessions,
      interviewCompletionRate: completionRate,
      failedAiEvaluations,
      resumeFailures,
      pendingSupportCases,
      recentPrivilegedActions,
      jobsCount,
      applicationsCount,
      totalRevenue,
      activeUsers,
      newUsersThisWeek: newUsers,
      platformAvgScore: scoreAgg[0]?.avgScore?.toFixed(1) ?? 0,
      activities,
      charts,
      recentErrors,
      diagnostics: {
        ai: getAiMetrics(),
        socket: getSocketMetrics(),
      },
    },
  });
};

// ─── GET /api/admin/users ──────────────────────────────────────────
exports.getAllUsers = async (req: ExpressRequest, res: ExpressResponse) => {
  const page    = Math.max(1, parseInt(String(req.query.page || ''), 10) || 1);
  const limit   = Math.min(100, Math.max(1, parseInt(String(req.query.limit || ''), 10) || 20));
  const skip    = (page - 1) * limit;
  const search  = String(req.query.search || '').trim().slice(0, 100);
  const role    = typeof req.query.role === 'string' ? req.query.role : undefined;
  const status  = typeof req.query.status === 'string' ? req.query.status : undefined;
  const requestedSort = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined;
  const sortBy  = requestedSort && ALLOWED_USER_SORT_FIELDS.has(requestedSort) ? requestedSort : 'createdAt';
  const sortDir = typeof req.query.sortDir === 'string' ? req.query.sortDir : 'desc';

  const filter: QueryFilter<AdminUserRecord> = {};
  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name:  { $regex: safeSearch, $options: 'i' } },
      { email: { $regex: safeSearch, $options: 'i' } },
    ];
  }
  if (role && role !== 'all') {
    filter.role = role;
  }
  
  if (status && status !== 'all') {
    if (status === 'active') {
      filter.isActive = true;
      filter.isBanned = false;
    } else if (status === 'inactive') {
      filter.isActive = false;
      filter.isBanned = false;
    } else if (status === 'banned') {
      filter.isBanned = true;
    } else if (status === 'premium') {
      filter.isPremium = true;
    }
  }

  // Build dynamic sort query
  const sortQuery: Record<string, 1 | -1> = {};
  sortQuery[sortBy] = sortDir === 'asc' ? 1 : -1;

  const [users, total] = await Promise.all([
    User.find(filter).sort(sortQuery).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { users, total, page, pages: Math.ceil(total / limit) },
  });
};

// ─── GET /api/admin/users/:id ──────────────────────────────────────
exports.getUserById = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const user = await User.findById(req.params.id)
    .populate('resumes')
    .populate({
      path: 'sessions',
      options: { sort: { createdAt: -1 } },
      populate: { path: 'interviewId', select: 'jobTitle company' }
    });
  if (!user) return next(new AppError('User not found.', 404));

  const [interviewCount, sessionCount, resumeCount] = await Promise.all([
    Interview.countDocuments({ userId: user._id }),
    Session.countDocuments({ userId: user._id }),
    Resume.countDocuments({ userId: user._id }),
  ]);

  res.status(200).json({
    success: true,
    data: { user, interviewCount, sessionCount, resumeCount },
  });
};

// ─── PATCH /api/admin/users/:id ────────────────────────────────────
exports.updateUser = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { name, role, isActive, isBanned, isPremium, credits, creditsChange } = req.body;

  // Prevent removing admin role from the super admin
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const target = await User.findById(req.params.id);
  if (!target) return next(new AppError('User not found.', 404));
  // Prevent modifying the super admin's own role
  if (target.email?.toLowerCase() === PROTECTED_ADMIN_EMAIL && role && role !== 'super_admin') {
    return next(new AppError('Cannot change the role of the super admin.', 403));
  }
  if (role !== undefined && role !== target.role && req.admin?.role !== 'super_admin') {
    return next(new AppError('Only a Super Admin can change user roles.', 403));
  }

  const beforeSnapshot = {
    name: target.name,
    role: target.role,
    isActive: target.isActive,
    isBanned: target.isBanned,
    isPremium: target.isPremium,
    credits: target.credits,
  };

  const allowedFields: Record<string, unknown> = {};
  if (name !== undefined) allowedFields.name = name;
  if (role !== undefined) allowedFields.role = role;
  if (isActive !== undefined) allowedFields.isActive = isActive;
  if (isBanned !== undefined) allowedFields.isBanned = isBanned;
  if (isPremium !== undefined) allowedFields.isPremium = isPremium;
  if (credits !== undefined) allowedFields.credits = credits;
  if (isActive === false || isBanned === true) {
    allowedFields.refreshTokens = [];
  }

  if (creditsChange !== undefined) {
    allowedFields.$inc = { credits: creditsChange };
  }

  const user = await User.findByIdAndUpdate(req.params.id, allowedFields, {
    returnDocument: 'after', runValidators: true,
  });
  if (!user) return next(new AppError('User not found.', 404));

  await recordAuditEvent({
    category: 'admin',
    action: 'ADMIN_USER_UPDATED',
    status: 'success',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'User',
    targetId: target._id,
    before: beforeSnapshot,
    after: {
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      isBanned: user.isBanned,
      isPremium: user.isPremium,
      credits: user.credits,
    },
    details: `Admin updated user ${target.email}`,
    req,
  });

  res.status(200).json({ success: true, user });
};

// ─── POST /api/admin/users/bulk ────────────────────────────────────
exports.bulkUserAction = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { userIds, action } = req.body;

  if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
    return next(new AppError('No user IDs provided.', 400));
  }

  if (!['activate', 'deactivate', 'ban', 'unban', 'delete'].includes(action)) {
    return next(new AppError('Invalid bulk action.', 400));
  }

  if (action === 'delete' && req.admin?.role !== 'super_admin') {
    return next(new AppError('Bulk deletion requires Super Admin privileges.', 403));
  }

  // Prevent modifying the super admin in bulk actions
  const safeUserIds: Types.ObjectId[] = [];
  const usersToInspect = await User.find({ _id: { $in: userIds } });
  
  usersToInspect.forEach(u => {
    if (u.email?.toLowerCase() !== PROTECTED_ADMIN_EMAIL) {
      safeUserIds.push(u._id);
    }
  });

  if (safeUserIds.length === 0) {
    return next(new AppError('No modifications allowed on the protected super admin account.', 403));
  }

  if (action === 'activate') {
    await User.updateMany({ _id: { $in: safeUserIds } }, { isActive: true });
  } else if (action === 'deactivate') {
    await User.updateMany({ _id: { $in: safeUserIds } }, { isActive: false, refreshTokens: [] });
  } else if (action === 'ban') {
    await User.updateMany({ _id: { $in: safeUserIds } }, { isBanned: true, refreshTokens: [] });
  } else if (action === 'unban') {
    await User.updateMany({ _id: { $in: safeUserIds } }, { isBanned: false });
  } else if (action === 'delete') {
    // Cascade delete user data for all targeted users
    await Promise.all([
      Interview.deleteMany({ userId: { $in: safeUserIds } }),
      Session.deleteMany({ userId: { $in: safeUserIds } }),
      Resume.deleteMany({ userId: { $in: safeUserIds } }),
      User.deleteMany({ _id: { $in: safeUserIds } }),
    ]);
  }

  await recordAuditEvent({
    category: 'admin',
    action: `ADMIN_BULK_USER_${action.toUpperCase()}`,
    status: 'success',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'User',
    details: `Bulk ${action} applied to ${safeUserIds.length} user(s)`,
    metadata: { count: safeUserIds.length, userIds: safeUserIds.map(String) },
    req,
  });

  res.status(200).json({
    success: true,
    message: `Bulk ${action} operation completed successfully on ${safeUserIds.length} users.`,
  });
};

// ─── DELETE /api/admin/users/:id ───────────────────────────────────
exports.deleteUser = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found.', 404));
  if (user.email?.toLowerCase() === PROTECTED_ADMIN_EMAIL) {
    return next(new AppError('Cannot delete the super admin account.', 403));
  }

  // Cascade delete all user data
  await Promise.all([
    Interview.deleteMany({ userId: user._id }),
    Session.deleteMany({ userId: user._id }),
    Resume.deleteMany({ userId: user._id }),
    user.deleteOne(),
  ]);

  await recordAuditEvent({
    category: 'admin',
    action: 'ADMIN_USER_DELETED',
    status: 'warning',
    outcome: 'success',
    actorId: req.admin?._id,
    actorRole: req.admin?.role,
    targetType: 'User',
    targetId: user._id,
    before: { email: user.email, role: user.role },
    details: `Super Admin permanently deleted user ${user.email}`,
    req,
  });

  res.status(200).json({ success: true, message: 'User and all associated data deleted.' });
};

// ─── POST /api/admin/users/:id/notes ───────────────────────────────
exports.addUserSupportNote = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const note = String(req.body?.note || '').trim();
  if (!note) return next(new AppError('Note text is required.', 400));

  const user = await User.findById(req.params.id).select('+supportNotes');
  if (!user) return next(new AppError('User not found.', 404));

  user.supportNotes.push({
    note: note.slice(0, 1000),
    adminId: req.admin._id,
    adminName: req.admin.name || 'Admin',
  });
  await user.save({ validateBeforeSave: false });

  await recordAuditEvent({
    category: 'support',
    action: 'ADMIN_USER_NOTE_ADDED',
    status: 'info',
    outcome: 'success',
    actorId: req.admin._id,
    actorRole: req.admin.role,
    targetType: 'User',
    targetId: user._id,
    details: `Added support note on user ${user.email}`,
    req,
  });

  res.status(201).json({ success: true, supportNotes: user.supportNotes });
};

// ─── GET /api/admin/users/:id/audit ────────────────────────────────
exports.getUserAuditHistory = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const logs = await AuditLog.find({
    $or: [{ userId: req.params.id }, { actorId: req.params.id }, { targetId: String(req.params.id) }],
  })
    .sort('-createdAt')
    .limit(50)
    .lean();

  res.status(200).json({ success: true, logs });
};

// ─── GET /api/admin/users/:id/export ───────────────────────────────
exports.exportUserData = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const user = await User.findById(req.params.id).lean();
  if (!user) return next(new AppError('User not found.', 404));

  const [interviews, sessions, resumes] = await Promise.all([
    Interview.find({ userId: user._id }).lean(),
    Session.find({ userId: user._id }).lean(),
    Resume.find({ userId: user._id }).select('-extractedText').lean(),
  ]);

  await recordAuditEvent({
    category: 'admin',
    action: 'ADMIN_USER_DATA_EXPORTED',
    status: 'info',
    outcome: 'success',
    actorId: req.admin._id,
    actorRole: req.admin.role,
    targetType: 'User',
    targetId: user._id,
    details: `Admin exported data bundle for ${user.email}`,
    req,
  });

  res.status(200).json({
    success: true,
    exportedAt: new Date().toISOString(),
    data: { user, interviews, sessions, resumes },
  });
};

// ─── POST /api/admin/users/:id/soft-delete ─────────────────────────
exports.softDeleteUser = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const user = await User.findById(req.params.id).select('+refreshTokens');
  if (!user) return next(new AppError('User not found.', 404));
  if (user.email?.toLowerCase() === PROTECTED_ADMIN_EMAIL) {
    return next(new AppError('Cannot soft-delete the super admin account.', 403));
  }

  user.deletedAt = new Date();
  user.isActive = false;
  user.refreshTokens = [];
  await user.save({ validateBeforeSave: false });

  await recordAuditEvent({
    category: 'admin',
    action: 'ADMIN_USER_SOFT_DELETED',
    status: 'warning',
    outcome: 'success',
    actorId: req.admin._id,
    actorRole: req.admin.role,
    targetType: 'User',
    targetId: user._id,
    details: `Soft-deleted user ${user.email}`,
    req,
  });

  res.status(200).json({ success: true, message: 'User soft-deleted and sessions revoked.' });
};

// ─── POST /api/admin/users/:id/restore ─────────────────────────────
exports.restoreUser = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid user ID.', 400));
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found.', 404));

  user.deletedAt = null;
  user.isActive = true;
  await user.save({ validateBeforeSave: false });

  await recordAuditEvent({
    category: 'admin',
    action: 'ADMIN_USER_RESTORED',
    status: 'success',
    outcome: 'success',
    actorId: req.admin._id,
    actorRole: req.admin.role,
    targetType: 'User',
    targetId: user._id,
    details: `Restored soft-deleted user ${user.email}`,
    req,
  });

  res.status(200).json({ success: true, user });
};

// ─── GET /api/admin/interviews ─────────────────────────────────────
exports.getAllInterviews = async (req: ExpressRequest, res: ExpressResponse) => {
  const page  = parseInt(String(req.query.page || ''))  || 1;
  const limit = parseInt(String(req.query.limit || '')) || 20;
  const skip  = (page - 1) * limit;

  const [interviews, total] = await Promise.all([
    Interview.find()
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email' }),
    Interview.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    data: { interviews, total, page, pages: Math.ceil(total / limit) },
  });
};

// ─── DELETE /api/admin/interviews/:id ──────────────────────────────
exports.deleteInterview = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const interview = await Interview.findById(req.params.id);
  if (!interview) return next(new AppError('Interview not found.', 404));

  await Promise.all([
    Session.deleteMany({ interviewId: interview._id }),
    interview.deleteOne(),
  ]);

  res.status(200).json({ success: true, message: 'Interview and its sessions deleted.' });
};

// ─── GET /api/admin/sessions ───────────────────────────────────────
exports.getAllSessions = async (req: ExpressRequest, res: ExpressResponse) => {
  const page  = parseInt(String(req.query.page || ''))  || 1;
  const limit = parseInt(String(req.query.limit || '')) || 20;
  const skip  = (page - 1) * limit;

  const [sessions, total] = await Promise.all([
    Session.find()
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate({ path: 'userId',      select: 'name email' })
      .populate({ path: 'interviewId', select: 'jobTitle company' }),
    Session.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    data: { sessions, total, page, pages: Math.ceil(total / limit) },
  });
};

// ─── DELETE /api/admin/sessions/:id ───────────────────────────────
exports.deleteSession = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findByIdAndDelete(req.params.id);
  if (!session) return next(new AppError('Session not found.', 404));

  res.status(200).json({ success: true, message: 'Session deleted.' });
};

// ─── GET /api/admin/resumes ────────────────────────────────────────
exports.getAllResumes = async (req: ExpressRequest, res: ExpressResponse) => {
  const page  = parseInt(String(req.query.page || ''))  || 1;
  const limit = parseInt(String(req.query.limit || '')) || 20;
  const skip  = (page - 1) * limit;

  const [resumes, total] = await Promise.all([
    Resume.find()
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email' }),
    Resume.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    data: { resumes, total, page, pages: Math.ceil(total / limit) },
  });
};

// ─── DELETE /api/admin/resumes/:id ────────────────────────────────
exports.deleteResume = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const resume = await Resume.findByIdAndDelete(req.params.id);
  if (!resume) return next(new AppError('Resume not found.', 404));

  res.status(200).json({ success: true, message: 'Resume deleted.' });
};
