const mongoose = require('mongoose');

const assessmentQuestionSchema = new mongoose.Schema(
  {
    questionText: { type: String, required: true },
    topic: { type: String, required: true },
    difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Intermediate' },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true, select: false },
    explanation: { type: String, required: true, select: false },
  },
  { _id: false }
);

const technicalAssessmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    subject: {
      type: String,
      enum: ['DBMS', 'Operating Systems', 'Computer Networks', 'OOP', 'SQL', 'System Design'],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Intermediate',
    },
    durationMinutes: { type: Number, min: 5, max: 60, default: 15 },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress',
    },
    questions: { type: [assessmentQuestionSchema], default: [] },
    answers: {
      type: [
        {
          questionIndex: { type: Number, required: true },
          selectedIndex: { type: Number, default: null },
          isCorrect: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    score: { type: Number, min: 0, max: 100, default: null },
    accuracy: { type: Number, min: 0, max: 100, default: null },
    weakTopics: { type: [String], default: [] },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null, index: true },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

technicalAssessmentSchema.index({ userId: 1, subject: 1, createdAt: -1 });

module.exports = mongoose.model('TechnicalAssessment', technicalAssessmentSchema);
