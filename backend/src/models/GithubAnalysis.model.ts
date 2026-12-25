const mongoose = require('mongoose');

const githubAnalysisSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  githubUserId: { type: String, default: null },
  githubLogin: { type: String, trim: true, maxlength: 100, default: null },
  repositoryFullName: { type: String, trim: true, maxlength: 200, required: true },
  repositoryUrl: { type: String, trim: true, maxlength: 500, required: true },
  defaultBranch: { type: String, trim: true, maxlength: 100, default: 'main' },
  consentedAt: { type: Date, required: true },
  accessScope: { type: [String], default: ['read:user', 'repo:status'] },
  analysis: { type: mongoose.Schema.Types.Mixed, required: true },
  questions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  readinessEvidence: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });

githubAnalysisSchema.index({ userId: 1, repositoryFullName: 1, createdAt: -1 });

module.exports = mongoose.model('GithubAnalysis', githubAnalysisSchema);
