const mongoose = require('mongoose');

const backgroundJobSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'failed', 'dead_letter'],
      default: 'queued',
      index: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
      min: 1,
    },
    lastError: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    lockedBy: {
      type: String,
      default: null,
    },
    leaseExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    timeoutMs: {
      type: Number,
      default: 120000,
      min: 1000,
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    nextRetryAt: { type: Date, default: null },
  },
  { timestamps: true }
);

backgroundJobSchema.index({ status: 1, leaseExpiresAt: 1, nextRetryAt: 1, createdAt: 1 });

module.exports = mongoose.model('BackgroundJob', backgroundJobSchema);
