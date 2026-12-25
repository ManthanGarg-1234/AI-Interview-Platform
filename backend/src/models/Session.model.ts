import type { HydratedDocument } from 'mongoose';

const mongoose: typeof import('mongoose') = require('mongoose');

type SessionFields = {
  answers: Array<{ aiScore: number | null }>;
};

const answerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  questionText: { type: String },
  answerText: { type: String, default: '' },
  answerAudio: { type: String, default: null }, // Cloudinary URL
  timeTaken: { type: Number, default: 0 },      // in seconds
  aiFeedback: { type: String, default: null },
  aiScore: { type: Number, min: 0, max: 10, default: null },
  skipped: { type: Boolean, default: false },
  evaluationStatus: { type: String, enum: ['pending', 'complete', 'failed', 'not_assessed'], default: 'pending' },
  evaluation: { type: mongoose.Schema.Types.Mixed, default: null },
  notes: { type: String, default: '', maxlength: 5000 },
  improvedAnswerDraft: { type: String, default: '', maxlength: 10000 },
  bookmarked: { type: Boolean, default: false },
  srStage: { type: Number, default: 0, min: 0 },
  srStatus: { type: String, enum: ['none', 'active', 'graduated'], default: 'none' },
  nextReviewAt: { type: Date, default: null },
  lastReviewedAt: { type: Date, default: null },
  retryAttempts: [{
    answerText: { type: String, default: '' },
    score: { type: Number, min: 0, max: 10, default: null },
    feedback: { type: mongoose.Schema.Types.Mixed, default: null },
    evaluationStatus: { type: String, enum: ['complete', 'failed'], default: 'complete' },
    createdAt: { type: Date, default: Date.now },
  }],
  feedbackCorrections: [{
    criterion: { type: String, trim: true, maxlength: 100, default: 'General' },
    reason: { type: String, enum: ['inaccurate', 'irrelevant', 'missing_context', 'other'], required: true },
    clarification: { type: String, trim: true, required: true, maxlength: 2000 },
    originalScore: { type: Number, min: 0, max: 10, default: null },
    createdAt: { type: Date, default: Date.now },
  }],
});

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    interviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Interview',
      required: true,
    },
    answers: [answerSchema],
    status: {
      type: String,
      enum: ['started', 'in_progress', 'completed', 'abandoned'],
      default: 'started',
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    permittedDurationMinutes: {
      type: Number,
      default: null,
      min: 5,
      max: 120,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    totalTimeTaken: {
      type: Number,
      default: 0, // in seconds
    },
    currentQuestionIndex: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingSeconds: {
      type: Number,
      default: null,
      min: 0,
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
    reconnectionCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentDifficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    overallScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    overallFeedback: {
      type: String,
      default: null,
    },
    strengths: [String],
    areasForImprovement: [String],
    recommendedResources: [String],
    evaluationStatus: { type: String, enum: ['pending', 'complete', 'partial', 'failed'], default: 'pending' },
    skillEvaluation: { type: [mongoose.Schema.Types.Mixed], default: [] },
    evaluationSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    shareToken: { type: String, default: null, index: true, sparse: true },
    isPubliclyShared: { type: Boolean, default: false },
    sharedAt: { type: Date, default: null },
    shareExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Auto-calculate overall score from individual answers
sessionSchema.methods.calculateOverallScore = function (this: HydratedDocument<SessionFields>) {
  const scoredAnswers = this.answers.filter(
    (answer): answer is (typeof answer & { aiScore: number }) => answer.aiScore !== null,
  );
  if (scoredAnswers.length === 0) return 0;
  const total = scoredAnswers.reduce((sum, answer) => sum + answer.aiScore, 0);
  return Math.round((total / (scoredAnswers.length * 10)) * 100);
};

module.exports = mongoose.model('Session', sessionSchema);
