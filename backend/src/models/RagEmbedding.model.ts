const mongoose = require('mongoose');

const ragEmbeddingSchema = new mongoose.Schema(
  {
    sourceHash: { type: String, required: true, index: true },
    chunkIndex: { type: Number, required: true, min: 0 },
    content: { type: String, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    embedding: { type: [Number], required: true },
  },
  { timestamps: true }
);

ragEmbeddingSchema.index({ sourceHash: 1, chunkIndex: 1 }, { unique: true });

module.exports = mongoose.model('RagEmbedding', ragEmbeddingSchema);
