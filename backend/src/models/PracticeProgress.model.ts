const mongoose = require('mongoose');

const practiceProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'PracticeQuestion', required: true },
  status: { type: String, enum: ['not_started', 'attempted', 'solved', 'revision'], default: 'not_started' },
  bookmarked: { type: Boolean, default: false },
  notes: { type: String, default: '', maxlength: 5000 },
  approachNotes: { type: String, default: '', maxlength: 5000 },
  timeComplexity: { type: String, default: '', maxlength: 100 },
  spaceComplexity: { type: String, default: '', maxlength: 100 },
  aiHintsUsed: { type: Number, default: 0, min: 0 },
  mistakeCount: { type: Number, default: 0, min: 0 },
  lastAnswer: { type: mongoose.Schema.Types.Mixed, default: null },
  isCorrect: { type: Boolean, default: null },
  attemptCount: { type: Number, default: 0, min: 0 },
  evaluationType: { type: String, enum: ['none', 'objective', 'self_report'], default: 'none' },
  mistakeClassification: {
    type: String,
    enum: ['none', 'conceptual', 'implementation', 'off_by_one', 'edge_case', 'complexity', 'time_management', 'unknown'],
    default: 'none',
  },
  attemptHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
  selfAssessment: { type: String, enum: ['confident', 'unsure', 'needs_review', null], default: null },
  answerRevealed: { type: Boolean, default: false },
  answeredAt: { type: Date, default: null },
  lastActiveAt: { type: Date, default: Date.now },
  xpAwarded: { type: Number, default: 0, min: 0 },
  srStage: { type: Number, default: 0, min: 0 },
  srStatus: { type: String, enum: ['none', 'active', 'graduated'], default: 'none' },
  nextReviewAt: { type: Date, default: null },
  lastReviewedAt: { type: Date, default: null },
}, { timestamps: true });

practiceProgressSchema.index({ userId: 1, questionId: 1 }, { unique: true });
practiceProgressSchema.index({ userId: 1, status: 1 });
practiceProgressSchema.index({ userId: 1, bookmarked: 1 });
practiceProgressSchema.index({ userId: 1, srStatus: 1, nextReviewAt: 1 });

module.exports = mongoose.model('PracticeProgress', practiceProgressSchema);
