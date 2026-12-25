const mongoose = require('mongoose');

const aiUsageSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true },
    provider: { type: String, required: true, default: 'groq', maxlength: 40 },
    model: { type: String, required: true, maxlength: 120 },
    feature: { type: String, required: true, index: true, maxlength: 120 },
    requests: { type: Number, default: 0, min: 0 },
    successes: { type: Number, default: 0, min: 0 },
    failures: { type: Number, default: 0, min: 0 },
    retries: { type: Number, default: 0, min: 0 },
    inputTokens: { type: Number, default: 0, min: 0 },
    outputTokens: { type: Number, default: 0, min: 0 },
    estimatedCostUsd: { type: Number, default: 0, min: 0 },
    latencyMs: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

aiUsageSchema.index({ date: 1, provider: 1, model: 1, feature: 1 }, { unique: true });

module.exports = mongoose.model('AiUsage', aiUsageSchema);
