const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  taskKey: { type: String, required: true },
  title: { type: String, required: true, maxlength: 180 },
  subject: { type: String, default: '' },
  topic: { type: String, default: '' },
  minutes: { type: Number, min: 5, max: 240, default: 30 },
  objective: { type: String, default: '' },
  reason: { type: String, default: '' },
  resourcePath: { type: String, default: '' },
  dueDate: { type: Date, default: Date.now },
  status: { type: String, enum: ['planned', 'completed', 'skipped'], default: 'planned' },
  userCreated: { type: Boolean, default: false },
}, { timestamps: true });

const planSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  weekStart: { type: Date, required: true },
  weeklyStudyHours: { type: Number, min: 1, max: 60, default: 5 },
  tasks: { type: [taskSchema], default: [] },
}, { timestamps: true });
planSchema.index({ userId: 1, weekStart: 1 }, { unique: true });
module.exports = mongoose.model('PreparationPlan', planSchema);
