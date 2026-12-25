const mongoose = require('mongoose');

const preparationPackSchema = new mongoose.Schema({
  roleKey: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true, maxlength: 120 },
  description: { type: String, required: true, maxlength: 1000 },
  competencies: { type: [String], default: [] },
  technicalConcepts: { type: [String], default: [] },
  dsaTopics: { type: [String], default: [] },
  coreCsTopics: { type: [String], default: [] },
  resumeRecommendations: { type: [String], default: [] },
  mockInterview: { type: mongoose.Schema.Types.Mixed, default: {} },
  behavioralTopics: { type: [String], default: [] },
  systemDesignTopics: { type: [String], default: [] },
  checklist: { type: [mongoose.Schema.Types.Mixed], default: [] },
  sources: { type: [mongoose.Schema.Types.Mixed], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('PreparationPack', preparationPackSchema);
