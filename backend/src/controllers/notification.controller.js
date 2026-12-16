const mongoose = require('mongoose');
const JobApplication = require('../models/JobApplication.model');
const Notification = require('../models/Notification.model');
const AppError = require('../utils/AppError');

async function syncApplicationNotifications(userId) {
  const now = new Date();
  const horizon = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const apps = await JobApplication.find({
    userId,
    status: { $nin: ['rejected', 'withdrawn'] },
  })
    .select('companyName jobTitle reminderAt deadline interviewSchedule')
    .lean();

  const candidates = [];
  for (const app of apps) {
    if (app.reminderAt && new Date(app.reminderAt) <= horizon) {
      const dateStr = new Date(app.reminderAt).toISOString().slice(0, 10);
      candidates.push({
        userId,
        type: 'follow_up_reminder',
        dedupeKey: `followup:${app._id}:${dateStr}`,
        title: `Follow up with ${app.companyName}`,
        message: `Reminder to follow up on your ${app.jobTitle} application.`,
        link: '/applications',
        scheduledFor: app.reminderAt,
      });
    }
    if (app.deadline && new Date(app.deadline) >= now && new Date(app.deadline) <= horizon) {
      const dateStr = new Date(app.deadline).toISOString().slice(0, 10);
      candidates.push({
        userId,
        type: 'deadline_alert',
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
          dedupeKey: `round:${app._id}:${round._id || round.roundName}:${dateStr}`,
          title: `Upcoming ${round.roundName} at ${app.companyName}`,
          message: `${app.jobTitle} interview scheduled for ${sched.toLocaleString()}.`,
          link: '/applications',
          scheduledFor: round.scheduledAt,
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
  }
}

exports.getNotifications = async (req, res) => {
  await syncApplicationNotifications(req.user._id);
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  const unreadCount = notifications.filter((n) => !n.readAt).length;
  res.status(200).json({ success: true, notifications, unreadCount });
};

exports.markNotificationRead = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid notification ID.', 400));
  }
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) return next(new AppError('Notification not found.', 404));
  res.status(200).json({ success: true, notification });
};

module.exports.syncApplicationNotifications = syncApplicationNotifications;
