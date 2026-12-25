const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'follow_up_reminder',
        'upcoming_interview',
        'deadline_alert',
        'preparation_reminder',
        'interview_created',
        'evaluation_completed',
        'resume_parsed',
        'application_updated',
        'readiness_milestone',
        'security_alert',
        'system',
      ],
      default: 'system',
    },
    category: {
      type: String,
      enum: ['interview', 'resume', 'application', 'learning', 'account', 'system'],
      default: 'system',
      index: true,
    },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'both'],
      default: 'in_app',
    },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'sent', 'partial', 'failed', 'skipped'],
      default: 'sent',
      index: true,
    },
    emailStatus: {
      type: String,
      enum: ['not_requested', 'pending', 'sent', 'failed', 'skipped'],
      default: 'not_requested',
    },
    attempts: {
      type: Number,
      default: 1,
      min: 0,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: '',
      maxlength: 500,
    },
    dedupeKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, required: true, maxlength: 500 },
    link: { type: String, default: '/applications' },
    scheduledFor: { type: Date, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
