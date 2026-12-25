const mongoose = require('mongoose');

const behaviorStorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  category: {
    type: String,
    enum: ['project', 'internship', 'leadership', 'teamwork', 'conflict', 'problem_solving', 'other'],
    default: 'project',
  },
  situation: { type: String, trim: true, maxlength: 4000, default: '' },
  task: { type: String, trim: true, maxlength: 4000, default: '' },
  action: { type: String, trim: true, maxlength: 8000, default: '' },
  result: { type: String, trim: true, maxlength: 4000, default: '' },
  aiSuggestions: { type: mongoose.Schema.Types.Mixed, default: null },
  generatedQuestions: { type: [String], default: [] },
  tags: { type: [String], default: [] },
}, { timestamps: true });

behaviorStorySchema.index({ userId: 1, category: 1, updatedAt: -1 });

module.exports = mongoose.model('BehaviorStory', behaviorStorySchema);
