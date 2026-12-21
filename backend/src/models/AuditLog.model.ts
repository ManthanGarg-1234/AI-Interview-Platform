/**
 * models/AuditLog.model.js
 *
 * Append-only Mongoose Schema for system-wide auditing logs.
 * Registers security signins, admin actions, AI completions, webhook payments, and support events.
 */

const mongoose: typeof import('mongoose') = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['auth', 'admin', 'ai', 'payment', 'scraper', 'email', 'security', 'support'],
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'warning', 'info'],
      default: 'success',
      index: true,
    },
    outcome: {
      type: String,
      enum: ['success', 'failed', 'denied'],
      default: 'success',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorRole: {
      type: String,
      default: null,
    },
    targetType: {
      type: String,
      default: null,
      trim: true,
    },
    targetId: {
      type: String,
      default: null,
      trim: true,
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    requestId: {
      type: String,
      default: null,
    },
    details: {
      type: String,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1, category: 1 });

const blockMutation = function () {
  throw new Error('AuditLog records are append-only and cannot be modified or deleted.');
};

auditLogSchema.pre('updateOne', blockMutation);
auditLogSchema.pre('updateMany', blockMutation);
auditLogSchema.pre('findOneAndUpdate', blockMutation);
auditLogSchema.pre('deleteOne', blockMutation);
auditLogSchema.pre('deleteMany', blockMutation);
auditLogSchema.pre('findOneAndDelete', blockMutation);

module.exports = mongoose.model('AuditLog', auditLogSchema);
