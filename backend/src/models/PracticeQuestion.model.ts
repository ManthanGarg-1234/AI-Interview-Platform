import type { HydratedDocument } from 'mongoose';

const mongoose: typeof import('mongoose') = require('mongoose');

type PracticeQuestionFields = {
  mode: 'INTERNAL' | 'EXTERNAL';
  practiceType: 'single_choice' | 'multiple_choice' | 'numeric' | 'conceptual' | 'external_resource';
  destinations: Array<{ platform: string; url: string }>;
  content: string;
  options: Array<{ id: string; text: string }>;
  answerKey: unknown;
  referenceAnswer: string;
};

const destinationSchema = new mongoose.Schema({
  platform: { type: String, required: true, trim: true },
  url: { type: String, required: true, trim: true },
}, { _id: false });

const answerOptionSchema = new mongoose.Schema({
  id: { type: String, required: true, trim: true },
  text: { type: String, required: true, trim: true },
}, { _id: false });

const companyAssociationSchema = new mongoose.Schema({
  company: { type: String, required: true, trim: true },
  classification: {
    type: String,
    enum: ['verified_reported_question', 'reported_candidate_experience', 'company_relevant_preparation', 'general_placement_resource'],
    required: true,
  },
}, { _id: false });

const practiceQuestionSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, trim: true },
  title: { type: String, required: true, trim: true },
  summary: { type: String, default: '' },
  mode: { type: String, enum: ['INTERNAL', 'EXTERNAL'], default: 'EXTERNAL', index: true },
  practiceType: { type: String, enum: ['single_choice', 'multiple_choice', 'numeric', 'conceptual', 'external_resource'], default: 'external_resource' },
  content: { type: String, default: '' },
  options: { type: [answerOptionSchema], default: [] },
  answerKey: { type: mongoose.Schema.Types.Mixed, select: false },
  explanation: { type: String, default: '', select: false },
  referenceAnswer: { type: String, default: '', select: false },
  numericTolerance: { type: Number, default: 0.01, min: 0 },
  estimatedMinutes: { type: Number, min: 1, max: 180 },
  category: { type: String, required: true, index: true },
  subject: { type: String, default: '' },
  sheet: { type: String, required: true, index: true },
  topic: { type: String, required: true, index: true },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], required: true },
  type: { type: String, enum: ['Coding', 'SQL', 'Aptitude', 'Reasoning', 'Verbal', 'Core CS', 'Interview theory'], required: true },
  tags: { type: [String], default: [] },
  destinations: { type: [destinationSchema], default: [] },
  companyAssociations: { type: [companyAssociationSchema], default: [] },
  active: { type: Boolean, default: true, index: true },
  source: { type: String, default: '' },
}, { timestamps: true });

practiceQuestionSchema.index({ category: 1, sheet: 1, topic: 1, active: 1 });
practiceQuestionSchema.index({ title: 'text', topic: 'text', tags: 'text' });

practiceQuestionSchema.pre('validate', function validatePracticeMode(this: HydratedDocument<PracticeQuestionFields>) {
  if (this.mode === 'EXTERNAL') {
    if (this.practiceType !== 'external_resource') this.invalidate('practiceType', 'External resources must use external_resource practice type.');
    if (!this.destinations?.length) this.invalidate('destinations', 'External questions need a practice destination.');
    for (const destination of this.destinations || []) {
      try {
        if (new URL(destination.url).protocol !== 'https:') this.invalidate('destinations', 'Destinations must use HTTPS.');
      } catch { this.invalidate('destinations', 'Destination URL is invalid.'); }
    }
    return;
  }

  if (!this.content?.trim()) this.invalidate('content', 'Internal questions need question content.');
  if (this.practiceType === 'single_choice' || this.practiceType === 'multiple_choice') {
    if (!Array.isArray(this.options) || this.options.length < 2) this.invalidate('options', 'Choice questions need at least two options.');
    const ids = new Set((this.options || []).map((option) => option.id));
    const keys = this.practiceType === 'multiple_choice' ? this.answerKey : [this.answerKey];
    if (!Array.isArray(keys) || !keys.length || keys.some((key) => !ids.has(String(key)))) this.invalidate('answerKey', 'Choice question answer key must reference its options.');
  } else if (this.practiceType === 'numeric') {
    if (!Number.isFinite(Number(this.answerKey))) this.invalidate('answerKey', 'Numerical questions need a numeric answer key.');
  } else if (this.practiceType === 'conceptual') {
    if (!this.referenceAnswer?.trim()) this.invalidate('referenceAnswer', 'Conceptual questions need a reference answer.');
  } else {
    this.invalidate('practiceType', 'Internal questions need a supported internal practice type.');
  }
});

module.exports = mongoose.model('PracticeQuestion', practiceQuestionSchema);
