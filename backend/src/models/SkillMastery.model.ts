const mongoose = require('mongoose');

const skillMasterySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    domain: {
      type: String,
      enum: ['dsa', 'core_cs', 'sql', 'interview', 'communication'],
      default: 'dsa',
    },
    topic: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    masteryScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
    },
    attempts: { type: Number, default: 0, min: 0 },
    mistakes: { type: Number, default: 0, min: 0 },
    recommendedDifficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Easy',
    },
    lastPracticedAt: { type: Date, default: Date.now },
    nextReviewAt: { type: Date, default: null },
  },
  { timestamps: true }
);

skillMasterySchema.index({ userId: 1, domain: 1, topic: 1 }, { unique: true });
skillMasterySchema.index({ userId: 1, nextReviewAt: 1 });

module.exports = mongoose.model('SkillMastery', skillMasterySchema);
