const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  questionText: { type: String, required: true },
  category: {
    type: String,
    enum: ['technical', 'behavioral', 'situational', 'hr', 'culture_fit'],
    default: 'technical',
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium',
  },
  expectedKeywords: [String],
  order: { type: Number, default: 0 },
  parentQuestionId: { type: mongoose.Schema.Types.ObjectId, default: null },
  isFollowUp: { type: Boolean, default: false },
  followUpReason: { type: String, default: '' },
  followUpCount: { type: Number, default: 0 },
  followUpGenerationStatus: { type: String, enum: ['not_requested', 'generating', 'generated', 'failed'], default: 'not_requested' },
  followUpAnswerId: { type: mongoose.Schema.Types.ObjectId, default: null },
});

const interviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    creationRequestId: { type: String, trim: true, select: false },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    jobTitle: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
    },
    jobDescription: {
      type: String,
      required: [true, 'Job description is required'],
      maxlength: [5000, 'Job description cannot exceed 5000 characters'],
    },
    company: {
      type: String,
      trim: true,
      default: null,
    },
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'lead', 'executive'],
      default: 'mid',
    },
    questionTypes: {
      type: [String],
      enum: ['technical', 'behavioral', 'situational', 'hr', 'culture_fit'],
      default: ['technical', 'behavioral'],
    },
    numberOfQuestions: {
      type: Number,
      min: 3,
      max: 20,
      default: 10,
    },
    difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'intermediate' },
    interviewMode: { type: String, enum: ['standard', 'deep_dive', 'rapid_fire', 'panel'], default: 'standard' },
    interviewerPersonality: { type: String, enum: ['balanced', 'friendly_mentor', 'strict_faang', 'pragmatic_lead'], default: 'balanced' },
    adaptiveDifficultyEnabled: { type: Boolean, default: true },
    durationMinutes: { type: Number, min: 5, max: 120, default: 30 },
    interviewLanguage: { type: String, enum: ['English', 'Hindi', 'Punjabi'], default: 'English' },
    explanationLanguage: { type: String, enum: ['English', 'Hindi', 'Punjabi'], default: 'English' },
    blueprint: { type: mongoose.Schema.Types.Mixed, default: null },
    questions: [questionSchema],
    status: {
      type: String,
      enum: ['draft', 'ready', 'in_progress', 'completed'],
      default: 'draft',
    },
    generationStatus: {
      type: String,
      enum: ['pending', 'generating', 'generated', 'failed'],
      default: 'pending',
    },
    generationError: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

interviewSchema.index(
  { userId: 1, creationRequestId: 1 },
  { unique: true, partialFilterExpression: { creationRequestId: { $type: 'string' } } },
);

module.exports = mongoose.model('Interview', interviewSchema);
