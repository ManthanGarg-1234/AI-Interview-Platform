import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Types } from 'mongoose';

const mongoose = require('mongoose');
const JobApplication = require('../models/JobApplication.model');
const Notification = require('../models/Notification.model');
const User = require('../models/User.model');
const AppError = require('../utils/AppError');
const PreparationPlan = require('../models/PreparationPlan.model');
const { enqueueNotification } = require('../services/notification.service');

async function syncApplicationNotifications(userId: Types.ObjectId) {
  const user = await User.findById(userId).select('notificationPreferences timezone').lean();
  if (user?.notificationPreferences?.applicationReminders === false) {
    return;
  }

  const now = new Date();
  const horizon = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const apps = await JobApplication.find({
    userId,
    status: { $nin: ['rejected', 'withdrawn'] },
  })
    .select('companyName jobTitle reminderAt followUpAt deadline interviewSchedule')
    .lean();

  const candidates = [];
  for (const app of apps) {
    if (app.reminderAt && new Date(app.reminderAt) <= horizon) {
      const dateStr = new Date(app.reminderAt).toISOString().slice(0, 10);
      candidates.push({
        userId,
        type: 'follow_up_reminder',
        category: 'application',
        channel: 'in_app',
        deliveryStatus: 'sent',
        deliveredAt: now,
        dedupeKey: `followup:${app._id}:${dateStr}`,
        title: `Follow up with ${app.companyName}`,
        message: `Reminder to follow up on your ${app.jobTitle} application.`,
        link: '/applications',
        scheduledFor: app.reminderAt,
      });
    }
    if (app.followUpAt && new Date(app.followUpAt) <= horizon) {
      const dateStr = new Date(app.followUpAt).toISOString().slice(0, 10);
      candidates.push({
        userId,
        type: 'follow_up_reminder',
        category: 'application',
        channel: 'in_app',
        deliveryStatus: 'sent',
        deliveredAt: now,
        dedupeKey: `followup:${app._id}:${dateStr}`,
        title: `Follow-up date: ${app.companyName}`,
        message: `Follow up on your ${app.jobTitle} application.`,
        link: '/applications',
        scheduledFor: app.followUpAt,
      });
    }
    if (app.deadline && new Date(app.deadline) >= now && new Date(app.deadline) <= horizon) {
      const dateStr = new Date(app.deadline).toISOString().slice(0, 10);
      candidates.push({
        userId,
        type: 'deadline_alert',
        category: 'application',
        channel: 'in_app',
        deliveryStatus: 'sent',
        deliveredAt: now,
        dedupeKey: `deadline:${app._id}:${dateStr}`,
        title: `Application deadline: ${app.companyName}`,
        message: `${app.jobTitle} deadline is approaching (${dateStr}).`,
        link: '/applications',
        scheduledFor: app.deadline,
      });
    }
    for (const round of app.interviewSchedule || []) {
      if (round.status !== 'scheduled') continue;
      const sched = new Date(round.scheduledAt);
      if (sched >= now && sched <= horizon) {
        const dateStr = sched.toISOString().slice(0, 13);
        candidates.push({
          userId,
          type: 'upcoming_interview',
          category: 'interview',
          channel: 'in_app',
          deliveryStatus: 'sent',
          deliveredAt: now,
          dedupeKey: `round:${app._id}:${round._id || round.roundName}:${dateStr}`,
          title: `Upcoming ${round.roundName} at ${app.companyName}`,
          message: `${app.jobTitle} interview scheduled for ${sched.toLocaleString()}.`,
          link: '/applications',
          scheduledFor: round.scheduledAt,
        });
      }
    }
  }

  if (user?.notificationPreferences?.learningReminders !== false) {
    const preparationPlans = await PreparationPlan.find({
      userId,
      tasks: {
        $elemMatch: {
          status: 'planned',
          dueDate: { $gte: now, $lte: horizon },
        },
      },
    }).lean();
    for (const plan of preparationPlans) {
      for (const task of plan.tasks || []) {
        if (task.status !== 'planned' || !task.dueDate) continue;
        const due = new Date(task.dueDate);
        if (due < now || due > horizon) continue;
        const dateStr = due.toISOString().slice(0, 10);
        candidates.push({
          userId,
          type: 'preparation_reminder',
          category: 'learning',
          channel: 'in_app',
          deliveryStatus: 'sent',
          deliveredAt: now,
          dedupeKey: `prep:${userId}:${task.taskKey}:${dateStr}`,
          title: `Preparation due: ${task.title}`,
          message: `${task.minutes} minutes planned — ${task.reason || 'Complete this preparation task.'}`,
          link: task.resourcePath || '/dashboard',
          scheduledFor: task.dueDate,
        });
      }
    }
  }

  if (candidates.length) {
    await Notification.bulkWrite(
      candidates.map((item) => ({
        updateOne: {
          filter: { userId: item.userId, dedupeKey: item.dedupeKey },
          update: { $setOnInsert: item },
          upsert: true,
        },
      })),
      { ordered: false }
    ).catch(() => {});
    if (user?.notificationPreferences?.emailEnabled !== false) {
      for (const candidate of candidates) {
        await enqueueNotification({
          userId,
          type: candidate.type,
          category: candidate.category,
          title: candidate.title,
          message: candidate.message,
          link: candidate.link,
          dedupeKey: candidate.dedupeKey,
          sendEmailNotification: true,
        }).catch(() => {});
      }
    }
  }
}

exports.getNotifications = async (req: ExpressRequest, res: ExpressResponse) => {
  await syncApplicationNotifications(req.user._id);
  const page = Math.max(1, parseInt(String(req.query?.page), 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query?.limit), 10) || 20));
  const skip = (page - 1) * limit;

  const query = Notification.find({ userId: req.user._id }).sort({ createdAt: -1 });
  const pagedQuery = typeof query.skip === 'function' ? query.skip(skip).limit(limit) : query.limit(limit);

  const [notifications, total, unreadCount] = await Promise.all([
    pagedQuery.lean(),
    typeof Notification.countDocuments === 'function'
      ? Notification.countDocuments({ userId: req.user._id })
      : Promise.resolve(null),
    typeof Notification.countDocuments === 'function'
      ? Notification.countDocuments({ userId: req.user._id, readAt: null })
      : Promise.resolve(null),
  ]);

  const resolvedTotal = total ?? notifications.length;
  const resolvedUnread = unreadCount ?? notifications.filter((n: { readAt?: Date | null }) => !n.readAt).length;

  res.status(200).json({
    success: true,
    notifications,
    unreadCount: resolvedUnread,
    total: resolvedTotal,
    page,
    pages: Math.max(1, Math.ceil(resolvedTotal / limit)),
  });
};

exports.markNotificationRead = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid notification ID.', 400));
  }
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { readAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!notification) return next(new AppError('Notification not found.', 404));
  const unreadCount = typeof Notification.countDocuments === 'function'
    ? await Notification.countDocuments({ userId: req.user._id, readAt: null })
    : undefined;
  res.status(200).json({ success: true, notification, unreadCount });
};

exports.markAllNotificationsRead = async (req: ExpressRequest, res: ExpressResponse) => {
  const result = await Notification.updateMany(
    { userId: req.user._id, readAt: null },
    { $set: { readAt: new Date() } }
  );
  res.status(200).json({
    success: true,
    modifiedCount: result?.modifiedCount ?? 0,
    unreadCount: 0,
  });
};

module.exports.syncApplicationNotifications = syncApplicationNotifications;
module.exports.syncAllApplicationNotifications = async () => {
  const users = await User.find({
    isActive: true,
    deletedAt: null,
    'notificationPreferences.applicationReminders': { $ne: false },
  }).select('_id').lean();
  for (const user of users) {
    await syncApplicationNotifications(user._id).catch(() => {});
  }
};
