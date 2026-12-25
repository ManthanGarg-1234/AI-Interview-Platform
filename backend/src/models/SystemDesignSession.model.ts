const mongoose = require('mongoose');

const diagramNodeSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { type: String, enum: ['client', 'load_balancer', 'application', 'database', 'cache', 'queue', 'object_storage', 'external'], required: true },
  label: { type: String, required: true, maxlength: 80 },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  notes: { type: String, default: '', maxlength: 1000 },
}, { _id: false });

const diagramEdgeSchema = new mongoose.Schema({
  id: { type: String, required: true },
  from: { type: String, required: true },
  to: { type: String, required: true },
  protocol: { type: String, default: 'HTTPS', maxlength: 40 },
  label: { type: String, default: '', maxlength: 120 },
}, { _id: false });

const systemDesignSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 160 },
  prompt: { type: String, required: true, maxlength: 5000 },
  status: { type: String, enum: ['in_progress', 'completed', 'abandoned'], default: 'in_progress' },
  functionalRequirements: { type: [String], default: [] },
  nonFunctionalRequirements: { type: [String], default: [] },
  estimations: { type: mongoose.Schema.Types.Mixed, default: {} },
  apiDesign: { type: mongoose.Schema.Types.Mixed, default: [] },
  databaseDesign: { type: mongoose.Schema.Types.Mixed, default: {} },
  nodes: { type: [diagramNodeSchema], default: [] },
  edges: { type: [diagramEdgeSchema], default: [] },
  transcript: { type: [mongoose.Schema.Types.Mixed], default: [] },
  evaluation: { type: mongoose.Schema.Types.Mixed, default: null },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

systemDesignSessionSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model('SystemDesignSession', systemDesignSessionSchema);
