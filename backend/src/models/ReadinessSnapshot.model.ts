const mongoose = require('mongoose');

const pillarScoreSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      enum: [
        'dsa',
        'technical_interview',
        'core_cs',
        'resume',
        'communication',
        'role_alignment',
      ],
      required: true,
    },
    label: { type: String, required: true },
    score: { type: Number, min: 0, max: 100, default: null },
    status: {
      type: String,
      enum: ['assessed', 'limited', 'missing'],
      default: 'missing',
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low', 'none'],
      default: 'none',
    },
    freshness: {
      type: String,
      enum: ['fresh', 'aging', 'stale', 'none'],
      default: 'none',
    },
    evidenceCount: { type: Number, default: 0, min: 0 },
    sampleSize: { type: Number, default: 0, min: 0 },
    weakSubtopics: { type: [String], default: [] },
    lastObservedAt: { type: Date, default: null },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const readinessSnapshotSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    overallScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    coverageRatio: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low', 'none'],
      default: 'none',
    },
    pillars: {
      type: [pillarScoreSchema],
      default: [],
    },
    missingAssessments: {
      type: [String],
      default: [],
    },
    weaknesses: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    skillGaps: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    recommendedActions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    explanation: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

readinessSnapshotSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('ReadinessSnapshot', readinessSnapshotSchema);
