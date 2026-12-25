const mongoose = require('mongoose');

const skillEvidenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    skill: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    normalizedSkill: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    pillar: {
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
    sourceType: {
      type: String,
      enum: [
        'interview_session',
        'resume_ats',
        'dsa_practice',
        'core_cs_practice',
        'technical_assessment',
        'communication_round',
        'profile',
        'job_application',
        'github_portfolio',
        'system_design',
      ],
      required: true,
    },
    sourceId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    score: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    evidenceText: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    observedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

skillEvidenceSchema.index({ userId: 1, normalizedSkill: 1, observedAt: -1 });
skillEvidenceSchema.index({ userId: 1, pillar: 1, observedAt: -1 });
skillEvidenceSchema.index({ userId: 1, sourceType: 1, sourceId: 1, normalizedSkill: 1 }, { unique: true });

module.exports = mongoose.model('SkillEvidence', skillEvidenceSchema);
