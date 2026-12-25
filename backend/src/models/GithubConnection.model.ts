const mongoose = require('mongoose');

const githubConnectionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  githubUserId: { type: String, required: true },
  login: { type: String, required: true, maxlength: 100 },
  encryptedAccessToken: { type: String, required: true, select: false },
  scopes: { type: [String], default: [] },
  consentedAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('GithubConnection', githubConnectionSchema);
