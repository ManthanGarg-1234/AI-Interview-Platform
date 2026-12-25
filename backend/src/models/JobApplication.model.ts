const mongoose = require('mongoose');

const interviewRoundSchema = new mongoose.Schema({
  roundName: { type: String, required: true, trim: true, maxlength: 80 },
  scheduledAt: { type: Date, required: true },
  notes: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' },
  timezone: { type: String, trim: true, maxlength: 100, default: 'UTC' },
}, { _id: true });

const jobApplicationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  companyName: { type: String, required: true, trim: true, maxlength: 120 },
  jobTitle: { type: String, required: true, trim: true, maxlength: 160 },
  location: { type: String, trim: true, maxlength: 120, default: '' },
  jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
  status: {
    type: String,
    enum: ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'],
    default: 'saved',
    index: true,
  },
  applicationDate: { type: Date, default: null },
  deadline: { type: Date, default: null },
  reminderAt: { type: Date, default: null },
  followUpAt: { type: Date, default: null },
  followUpCompletedAt: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 4000, default: '' },
  resumeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', default: null },
  linkedSessionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Session' }],
  interviewSchedule: { type: [interviewRoundSchema], default: [] },
  statusHistory: {
    type: [{ status: String, changedAt: { type: Date, default: Date.now } }],
    default: [],
  },
  preparationChecklist: {
    type: [{
      key: { type: String, required: true, maxlength: 80 },
      title: { type: String, required: true, maxlength: 160 },
      completed: { type: Boolean, default: false },
      completedAt: { type: Date, default: null },
    }],
    default: [],
  },
}, { timestamps: true });

jobApplicationSchema.index({ userId: 1, updatedAt: -1 });
jobApplicationSchema.index({ userId: 1, status: 1, applicationDate: -1 });
jobApplicationSchema.index({ userId: 1, deadline: 1 });

module.exports = mongoose.model('JobApplication', jobApplicationSchema);
